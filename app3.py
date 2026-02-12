"""FastAPI backend implementation for the AI Resume Builder experience."""

from __future__ import annotations

import base64
import io
import json
import logging
import os
import re
import uuid
import time
from datetime import datetime
from functools import lru_cache
from typing import Any, Dict, List, Optional

import google.generativeai as genai
from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from Templates import RESUME_TEMPLATES, generate_professional_resume_pdf
from ai_prompts import (
    get_mode_selection_prompt,
    get_intent_classification_prompt,
    get_resume_analyzed_prompt,
    get_standard_conversation_prompt,
    get_transformation_conversation_prompt,
    get_update_conversation_prompt,
)
from resume_parser import (
    analyze_resume_gaps,
    extract_text_from_docx,
    extract_text_from_pdf,
    parse_resume_with_ai,
)

load_dotenv()

logger = logging.getLogger("resume_builder_api")
logging.basicConfig(level=logging.INFO)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
ALLOWED_ORIGINS = os.getenv("ALLOWED_ORIGINS", "*")


def configure_gemini() -> bool:
    """Configure Gemini client if the API key exists."""
    if GEMINI_API_KEY and GEMINI_API_KEY != "YOUR_GEMINI_API_KEY_HERE":
        genai.configure(api_key=GEMINI_API_KEY)
        return True
    logger.error("Gemini API key missing. Set GEMINI_API_KEY in your environment.")
    return False


GEMINI_READY = configure_gemini()


def ensure_model_available() -> None:
    """Ensure the Gemini model can be instantiated."""
    global GEMINI_READY  # noqa: PLW0603 - we explicitly update the module flag
    if not GEMINI_READY:
        GEMINI_READY = configure_gemini()
    if not GEMINI_READY:
        raise HTTPException(status_code=500, detail="Gemini API key is not configured.")


@lru_cache(maxsize=1)
def get_gemini_model():
    """Return a cached Gemini model instance."""
    ensure_model_available()
    return genai.GenerativeModel("gemini-2.5-flash")


def build_origin_list() -> List[str]:
    if ALLOWED_ORIGINS == "*":
        return ["*"]
    return [origin.strip() for origin in ALLOWED_ORIGINS.split(",") if origin.strip()]


app = FastAPI(
    title="AI Resume Builder API",
    version="1.0.0",
    description="Backend service that powers the AI Resume Builder frontend.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=build_origin_list(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class SessionCreateResponse(BaseModel):
    session_id: str
    assistant_message: str
    mode: Optional[str] = None


class ChatRequest(BaseModel):
    session_id: str
    message: str = Field(..., description="Latest user message.")


class ChatResponse(BaseModel):
    session_id: str
    assistant_message: str
    mode: Optional[str]
    resume_data: Dict[str, Any]
    resume_uploaded: bool
    waiting_for_upload: bool
    messages: List[Dict[str, str]]
    completeness_score: int = 0


class UploadResponse(BaseModel):
    session_id: str
    analysis_message: str
    resume_uploaded: bool
    resume_data: Dict[str, Any]
    original_resume_data: Dict[str, Any]


class GenerateRequest(BaseModel):
    session_id: str
    template_key: Optional[str] = Field(
        default=None, description="Preferred resume template key."
    )


class GenerateResponse(BaseModel):
    session_id: str
    filename: str
    template_key: str
    generation_count: int
    pdf_base64: str
    resume_data: Dict[str, Any]


def create_default_session() -> Dict[str, Any]:
    """Build the default session state (mirrors former Streamlit session_state)."""
    return {
        "messages": [
            {
                "role": "assistant",
                "content": get_mode_selection_prompt(),
            }
        ],
        "resume_data": {
            "target_role": "",
            "industry": "",
            "resume_structure": {},
            "collected_data": {},
            "question_count": {},
        },
        "resume_template_decided": False,
        "selected_template": None,
        "ai_suggested_template": None,
        "mode": None,
        "mode_selected": False,
        "resume_uploaded": False,
        "original_resume_data": None,
        "gap_analysis": None,
        "waiting_for_upload": False,
        "last_generated_resume": None,
        "generation_count": 0,
    }


SESSIONS: Dict[str, Dict[str, Any]] = {}


def require_session(session_id: str) -> Dict[str, Any]:
    session = SESSIONS.get(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")
    return session


def deep_merge_lists(existing_list, new_list):
    """Deep merge two lists of dictionaries, avoiding duplicates but updating existing ones."""
    if not existing_list:
        return new_list
    if not new_list:
        return existing_list

    merged = existing_list.copy()

    for new_item in new_list:
        is_duplicate = False

        if isinstance(new_item, dict):
            for i, existing_item in enumerate(merged):
                if isinstance(existing_item, dict):
                    similarity_score = 0
                    total_checks = 0

                    # Check similarity based on key fields
                    for key in new_item.keys():
                        if key in existing_item and str(new_item[key]).strip() and str(existing_item[key]).strip():
                            total_checks += 1
                            if (
                                str(new_item[key]).lower().strip()
                                == str(existing_item[key]).lower().strip()
                            ):
                                similarity_score += 1
                    
                    # If very similar (likely the same entry), update it
                    if total_checks > 0 and similarity_score / total_checks > 0.5:
                        # Merge the new item into the existing one
                        merged[i] = {**existing_item, **new_item}
                        is_duplicate = True
                        break

        if not is_duplicate:
            merged.append(new_item)

    return merged


def merge_resume_data(original_data, new_data, mode="new"):
    """
    Intelligently merge original resume with new collected data.
    
    Modes:
    - "new" / "transform": Conservative merge. Preserves old data, appends new data. Safe for building up profiles.
    - "update": Aggressive merge. If a list is provided in new_data, it REPLACES the original list. 
                This allows deletions and edits without duplication.
    """
    if not original_data:
        return new_data
    if not new_data:
        return original_data

    merged = {}
    all_keys = set(list(original_data.keys()) + list(new_data.keys()))
    
    # Critical fields that should ALWAYS be preserved if not explicitly updated
    critical_fields = ['certifications', 'extra_curricular_activities', 'achievements', 'projects', 'education', 'experience', 'custom_sections']

    for key in all_keys:
        original_value = original_data.get(key)
        new_value = new_data.get(key)
        
        # 1. New data has value -> Use it (or merge it)
        if new_value is not None:
             if isinstance(original_value, list) and isinstance(new_value, list):
                 if mode == "update":
                     # CRITICAL FIX: In update mode, We TRUST the AI's "new_value" list completely.
                     # If user said "delete education", AI returns [], so we use [].
                     # If user said "change CGPA", AI returns [corrected_item], so we use [corrected_item].
                     merged[key] = new_value 
                 else:
                     # In build/transform mode, we accumulate data safely
                     merged[key] = deep_merge_lists(original_value, new_value)
             
             elif isinstance(original_value, dict) and isinstance(new_value, dict):
                 merged[key] = {**original_value, **new_value}
             
             else:
                 # Primitive values (strings) - Overwrite
                 if str(new_value).strip():
                     merged[key] = new_value
                 else:
                     merged[key] = original_value

        # 2. New data is None (or empty) -> Keep original 
        else:
             merged[key] = original_value
             
    return merged


def detect_mode_from_response(user_message):
    """Detect if user wants new, transform, or update mode."""
    message_lower = user_message.lower()

    new_keywords = [
        "new",
        "fresh",
        "scratch",
        "start over",
        "create new",
        "from beginning",
        "1",
        "option 1",
        "first option",
    ]
    if any(keyword in message_lower for keyword in new_keywords):
        return "new"

    transform_keywords = [
        "transform",
        "different role",
        "career change",
        "switch",
        "transition",
        "reposition",
        "2",
        "option 2",
        "second option",
    ]
    if any(keyword in message_lower for keyword in transform_keywords):
        return "transform"

    update_keywords = [
        "update",
        "add",
        "promotion",
        "new job",
        "recent",
        "latest",
        "refresh",
        "modify",
        "same role",
        "3",
        "option 3",
        "third option",
    ]
    if any(keyword in message_lower for keyword in update_keywords):
        return "update"

    if any(word in message_lower for word in ["upload", "existing", "current", "have resume"]):
        return "clarify"

    return None


def detect_intent_with_ai(user_message, conversation_history):
    """Use AI to classify user intent more accurately than keywords."""
    try:
        model = get_gemini_model()
        prompt = get_intent_classification_prompt(user_message, conversation_history)
        
        response = model.generate_content(
            prompt, 
            generation_config={"response_mime_type": "application/json"}
        )
        
        result = json.loads(response.text)
        return result
    except Exception as e:
        logger.error("Intent classification failed: %s", e)
        # Fallback to keyword matching if AI fails
        keyword_mode = detect_mode_from_response(user_message)
        if keyword_mode == "new": return {"intent": "NEW_RESUME"}
        if keyword_mode == "update": return {"intent": "UPDATE_EXISTING"}
        if keyword_mode == "transform": return {"intent": "TRANSFORM_ROLE"}
        return {"intent": "GENERAL_CHAT"}


def recommend_template_with_ai(target_role, industry):
    """AI analyzes role and recommends best template."""
    try:
        model = get_gemini_model()
        templates_info = ""
        for key, template in RESUME_TEMPLATES.items():
            templates_info += (
                f"\n{key}: {template['name']} - {template['description']} "
                f"(Best for: {', '.join(template['best_for'])})"
            )

        prompt = f"""
        You are a resume design expert. Recommend the BEST resume template for this candidate.

        Target Role: {target_role}
        Industry: {industry}

        Available Templates:
        {templates_info}

        Return ONLY the template key and a brief explanation.
        Format: template_key|explanation
        """

        response = model.generate_content(prompt)
        result = response.text.strip()

        if "|" in result:
            template_key, explanation = result.split("|", 1)
            template_key = template_key.strip()

            if template_key in RESUME_TEMPLATES:
                return template_key, explanation.strip()

        return "modern_tech", "Modern tech template selected."

    except Exception as exc:  # pragma: no cover - depends on external API
        logger.warning("Template recommendation failed: %s", exc)
        return "modern_tech", "Modern tech template selected."


def enhance_resume_content(raw_resume_data, target_role, industry, mode="new"):
    """AI enhancement layer - rewrites and polishes all resume content."""
    try:
        model = get_gemini_model()
        collected = raw_resume_data.get("collected_data", {})

        if not collected:
            raise ValueError("No resume data to enhance.")

        enhancement_prompt = f"""
You are a professional resume writer. Transform the following resume data into polished, professional content.

Target Role: {target_role}
Industry: {industry}

Current Resume Data:
{json.dumps(collected, indent=2)}

CRITICAL INSTRUCTIONS:
1. Return ONLY a valid JSON object, nothing else
2. Enhance and polish all descriptions to be professional and impactful
3. Use action verbs and quantify achievements where possible
4. Keep the same structure but improve the writing
5. Do not add fake information - only enhance what's provided

Return format (MUST be valid JSON):
{{
    "summary": "Enhanced professional summary",
    "experience": [
        {{
            "title": "Job Title",
            "company": "Company Name",
            "location": "Location",
            "start_date": "Start Date",
            "end_date": "End Date",
            "description": "Enhanced bullet points with strong action verbs"
        }}
    ],
    "projects": [
        {{
            "title": "Project Name",
            "description": "Enhanced project description with impact",
            "technologies": ["tech1", "tech2"],
            "link": "url if provided"
        }}
    ],
    "education": [
        {{
            "degree": "Degree",
            "institution": "School Name",
            "location": "Location",
            "graduation_date": "Date",
            "gpa": "GPA if provided"
        }}
    ],
    "skills": ["skill1", "skill2"],
    "technical_skills": {{"category": ["skills"]}},
    "certifications": [
        {{
            "name": "Certification",
            "issuer": "Issuer",
            "date": "Date"
        }}
    ],
    "achievements": ["achievement1", "achievement2"],
    "extra_curricular_activities": ["activity1", "activity2"]
}}

RESPOND WITH ONLY THE JSON OBJECT, NO OTHER TEXT.
"""

        response = model.generate_content(enhancement_prompt)
        response_text = response.text.strip()

        response_text = response_text.replace("```json", "").replace("```", "").strip()

        json_match = re.search(r"\{.*\}", response_text, re.DOTALL)
        if json_match:
            return json.loads(json_match.group())

        raise ValueError("No valid JSON found in AI response.")

    except Exception as error:  # pragma: no cover - depends on external API
        logger.error("Enhancement failed: %s", error)
        # Retry logic
        for attempt in range(3):
            try:
                logger.info(f"Retrying enhancement (attempt {attempt + 1}/3)...")
                time.sleep(1)  # Simple backoff
                response = model.generate_content(enhancement_prompt)
                response_text = response.text.strip()
                response_text = response_text.replace("```json", "").replace("```", "").strip()
                json_match = re.search(r"\{.*\}", response_text, re.DOTALL)
                if json_match:
                    return json.loads(json_match.group())
            except Exception as retry_error:
                logger.error(f"Retry {attempt + 1} failed: {retry_error}")
        
        # Fallback if all retries fail
        collected = raw_resume_data.get("collected_data", {})
        return {
            "summary": collected.get("summary", ""),
            "experience": collected.get("experience", []),
            "projects": collected.get("projects", []),
            "education": collected.get("education", []),
            "skills": collected.get("skills", []),
            "technical_skills": collected.get("technical_skills", {}),
            "certifications": collected.get("certifications", []),
            "achievements": collected.get("achievements", []),
            "extra_curricular_activities": collected.get("extra_curricular_activities", []),
            "custom_sections": collected.get("custom_sections", []),
        }


def get_ai_response_and_data(session):
    """
    Single-turn AI interaction: Gets conversational response AND data updates.
    Returns: (assistant_message, resume_data_updates)
    """
    try:
        model = get_gemini_model()
        conversation_history = session["messages"]
        current_resume_data = session["resume_data"]
        question_count = current_resume_data.get("question_count", {})
        mode = session.get("mode") or "new"

        if mode == "transform" and session.get("original_resume_data"):
            target_role = current_resume_data.get("target_role", "")
            prompt = get_transformation_conversation_prompt(
                session["original_resume_data"],
                target_role,
                session.get("gap_analysis"),
                conversation_history,
                question_count,
            )
        elif mode == "update" and session.get("original_resume_data"):
            prompt = get_update_conversation_prompt(
                session["original_resume_data"],
                conversation_history,
                question_count,
            )
        else:
            prompt = get_standard_conversation_prompt(
                current_resume_data, conversation_history, question_count
            )

        # Use JSON mode for reliability
        response = model.generate_content(
            prompt, 
            generation_config={"response_mime_type": "application/json"}
        )
        
        try:
            response_json = json.loads(response.text)
            message = response_json.get("assistant_response", "I'm ready to help.")
            updates = response_json.get("resume_data_updates", {})
            return message, updates
        except json.JSONDecodeError:
            # Fallback for plain text response (rare with JSON mode)
            logger.error("Failed to parse JSON from AI response: %s", response.text)
            return response.text, {}

    except Exception as e:  # pragma: no cover - depends on external API
        import traceback
        with open("debug_error.log", "a") as f:
            f.write(f"ERROR in get_ai_response_and_data: {str(e)}\n")
            f.write(traceback.format_exc())
            f.write("\n" + "="*50 + "\n")
        logger.error("AI conversation error: %s", e)
        return "❌ Error: Unable to process your request right now.", {}





def check_resume_completeness(session):
    """Check if enough data exists for resume generation."""
    resume_data = session["resume_data"]
    collected = resume_data.get("collected_data", {})
    if not collected:
        return False

    if session.get("mode") in ["transform", "update"] and session.get("original_resume_data"):
        return bool(resume_data.get("target_role", "").strip())

    contact = collected.get("contact", {})
    name = contact.get("name", "") or collected.get("name", "")
    email = contact.get("email", "") or collected.get("email", "")
    phone = contact.get("phone", "") or collected.get("phone", "")

    has_complete_contact = bool(name.strip() and email.strip() and phone.strip())

    has_summary = bool(collected.get("summary", "").strip())
    has_experience = len(collected.get("experience", [])) > 0
    has_education = len(collected.get("education", [])) > 0
    has_skills = len(collected.get("skills", [])) > 0 or len(collected.get("technical_skills", {})) > 0

    section_count = sum([has_summary, has_experience, has_education, has_skills])

    return has_complete_contact and section_count >= 3


def calculate_completeness(session) -> int:
    """Calculate a 0-100 score for resume completeness."""
    score = 0
    resume_data = session["resume_data"]
    collected = resume_data.get("collected_data", {})
    
    # Target Role (10%)
    if resume_data.get("target_role"):
        score += 10
        
    # Contact Info (15%)
    contact = collected.get("contact", {}) or collected.get("contact_info", {})
    if contact.get("name"): score += 5
    if contact.get("email"): score += 5
    if contact.get("phone"): score += 5
    
    # Summary (10%)
    if collected.get("summary"):
        score += 10
        
    # Experience (25%) - expect at least 1
    if collected.get("experience") and len(collected.get("experience")) > 0:
        score += 25
        
    # Education (15%)
    if collected.get("education") and len(collected.get("education")) > 0:
        score += 15
        
    # Skills (15%)
    if collected.get("skills") and len(collected.get("skills")) > 0:
        score += 15
    elif collected.get("technical_skills"):
        score += 15
        
    # Projects/Achievements/Extras (10%)
    has_extras = (
        len(collected.get("projects", [])) > 0 or 
        len(collected.get("achievements", [])) > 0 or
        len(collected.get("extra_curricular_activities", [])) > 0
    )
    if has_extras:
        score += 10
        
    return min(100, score)


def build_chat_response(session_id: str, session: Dict[str, Any], assistant_message: str) -> ChatResponse:
    return ChatResponse(
        session_id=session_id,
        assistant_message=assistant_message,
        mode=session.get("mode"),
        resume_data=session["resume_data"],
        resume_uploaded=session.get("resume_uploaded", False),
        waiting_for_upload=session.get("waiting_for_upload", False),
        messages=session["messages"],
        completeness_score=calculate_completeness(session),
    )


@app.post("/session", response_model=SessionCreateResponse)
def create_session():
    session_id = str(uuid.uuid4())
    session_state = create_default_session()
    SESSIONS[session_id] = session_state
    initial_message = session_state["messages"][0]["content"]
    return SessionCreateResponse(
        session_id=session_id, assistant_message=initial_message, mode=None
    )


@app.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest):
    session = require_session(request.session_id)
    prompt = request.message.strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Message cannot be empty.")
    
    if len(prompt) > 2000:
        raise HTTPException(status_code=400, detail="Message is too long. Please limit to 2000 characters.")

    if not session.get("mode_selected"):
        # Use AI to understand intent instead of simple keywords
        classification = detect_intent_with_ai(prompt, session["messages"])
        intent = classification.get("intent")
        confidence = classification.get("confidence", 0)

        # Handle Template Change (can happen anytime, but treated as mode selection if early)
        if intent == "CHANGE_TEMPLATE":
             template_pref = classification.get("template_preference", "modern")
             # Map preference to key logic (simplified for now, ideally mapped to RESUME_TEMPLATES keys)
             # just acknowledgement for now or set state if needed
             session["messages"].append({"role": "user", "content": prompt})
             response_msg = f"I can definitely make it look more {template_pref}. Let's focus on the content first. Do you want to create a NEW resume, UPDATE your existing one, or TARGET a new role?"
             session["messages"].append({"role": "assistant", "content": response_msg})
             return build_chat_response(request.session_id, session, response_msg)

        if intent == "TRANSFORM_ROLE":
            session["mode"] = "transform"
            session["mode_selected"] = True
            session["waiting_for_upload"] = True
            session["resume_data"]["target_role"] = classification.get("target_role")
            msg = f"Great choice! Targeting a {classification.get('target_role') or 'new role'} requires a strategic resume. Please upload your existing resume."
            session["messages"].append({"role": "user", "content": prompt})
            session["messages"].append({"role": "assistant", "content": msg})
            return build_chat_response(request.session_id, session, msg)

        if intent == "UPDATE_EXISTING":
            session["mode"] = "update"
            session["mode_selected"] = True
            session["waiting_for_upload"] = True
            msg = "Sure, let's update your resume. Please upload your current one so I can see what we're working with."
            session["messages"].append({"role": "user", "content": prompt})
            session["messages"].append({"role": "assistant", "content": msg})
            return build_chat_response(request.session_id, session, msg)

        if intent == "NEW_RESUME":
            session["mode"] = "new"
            session["mode_selected"] = True
            target_role = classification.get("target_role")
            if target_role:
                 session["resume_data"]["target_role"] = target_role
                 msg = f"Exciting! Let's build a {target_role} resume from scratch. You can paste your bio or LinkedIn details to get started fast."
            else:
                 msg = "Great! Let's create your resume from scratch. What job role are you targeting?"
            
            session["messages"].append({"role": "user", "content": prompt})
            session["messages"].append({"role": "assistant", "content": msg})
            return build_chat_response(request.session_id, session, msg)

        # If intent is unclear (GENERAL_CHAT), fall through to normal chat logic or ask for clarification
        if intent == "GENERAL_CHAT" and confidence < 0.8:
             pass # Let normal chat handle it, or ask to choose mode

    session["messages"].append({"role": "user", "content": prompt})

    # Single Turn: Get response AND data updates
    ai_response, data_updates = get_ai_response_and_data(session)
    
    session["messages"].append({"role": "assistant", "content": ai_response})

    # Merge data updates
    if data_updates:
        # 1. Update target role/industry if present
        if data_updates.get("target_role"):
            session["resume_data"]["target_role"] = data_updates["target_role"]
        if data_updates.get("industry"):
            session["resume_data"]["industry"] = data_updates["industry"]
            
        # 2. Update collected data
        if data_updates.get("collected_data"):
            session["resume_data"]["collected_data"] = merge_resume_data(
                session["resume_data"]["collected_data"], 
                data_updates["collected_data"],
                mode=session.get("mode", "new")
            )
            
            # Update question count to avoid repetition
            question_count = session["resume_data"].get("question_count", {})
            for field in data_updates["collected_data"].keys():
                question_count[field] = question_count.get(field, 0) + 1
            session["resume_data"]["question_count"] = question_count
            
    # Save/Update session
    SESSIONS[request.session_id] = session

    return build_chat_response(request.session_id, session, ai_response)


@app.post("/upload", response_model=UploadResponse)
async def upload_resume(session_id: str = Form(...), file: UploadFile = File(...)):
    session = require_session(session_id)

    # REMOVED strict check to allow unsolicited uploads
    # if session.get("mode") not in ["transform", "update"]: ...

    if not file.filename:
        raise HTTPException(status_code=400, detail="File must have a name.")

    contents = await file.read()
    file_buffer = io.BytesIO(contents)

    try:
        if file.filename.lower().endswith(".pdf"):
            resume_text = extract_text_from_pdf(file_buffer)
        elif file.filename.lower().endswith(".docx"):
            resume_text = extract_text_from_docx(file_buffer)
        else:
            raise HTTPException(status_code=400, detail="Only PDF and DOCX files are supported.")

        model = get_gemini_model()
        parsed_data = parse_resume_with_ai(resume_text, model)

        session["original_resume_data"] = parsed_data
        session["resume_uploaded"] = True
        session["waiting_for_upload"] = False
        session["resume_data"]["collected_data"] = parsed_data.copy()

        contact_info = parsed_data.get("contact_info", {})
        if isinstance(contact_info, dict):
            session["resume_data"]["collected_data"]["contact_info"] = contact_info.copy()
            session["resume_data"]["collected_data"]["contact"] = contact_info.copy()

            for key in ["name", "email", "phone", "location", "linkedin"]:
                if contact_info.get(key):
                    session["resume_data"]["collected_data"][key] = contact_info[key]
        
        # If mode was already selected, give specific response
        if session.get("mode") == "update":
            analysis_message = f"""✅ I've analyzed your resume! Here's what I found:

📊 **Summary:**
- {len(parsed_data.get("experience", []))} work experience entries
- {len(parsed_data.get("education", []))} education entries
- {len(parsed_data.get("skills", []))}+ skills listed

Since you want to **update** your resume, I can help you:
- Add new work experience or promotions
- Include recent projects or achievements
- Update skills and certifications
- Refresh descriptions and improve impact
- Polish existing content

**What would you like to update?** Tell me about your recent changes!"""
        elif session.get("mode") == "transform":
             target_role = session["resume_data"].get("target_role", "your new role")
             analysis_message = f"""✅ Resume received! I see your experience.

 now let's pivot this to target **{target_role}**.
 I'll identify gaps and reframe your experience to highlight transferrable skills. 
 
 Ready to see the gap analysis?"""
        else:
             # Mode NOT selected yet - Ask user for intent based on upload
             session["mode"] = "analyzing" # distinct state
             analysis_message = f"""✅ I've analyzed your resume! found {len(parsed_data.get("experience", []))} experience entries.
             
I can help you in two ways:

1. **Update this resume** (Add new job, promotion, or polish content)
2. **Target a new role** (Change careers or apply for a specific job)

Which would you like to do?"""

        session["messages"].append({"role": "assistant", "content": analysis_message})

        return UploadResponse(
            session_id=session_id,
            analysis_message=analysis_message,
            resume_uploaded=True,
            resume_data=session["resume_data"],
            original_resume_data=session["original_resume_data"],
        )

    except HTTPException:
        raise
    except Exception as exc:  # pragma: no cover - depends on external libs
        logger.error("Error analyzing resume: %s", exc)
        raise HTTPException(status_code=500, detail="Failed to parse resume file.") from exc


@app.post("/generate", response_model=GenerateResponse)
def generate_resume(request: GenerateRequest):
    session = require_session(request.session_id)

    if not session["resume_data"].get("collected_data"):
        raise HTTPException(status_code=400, detail="No resume data available to generate PDF.")

    target_role = session["resume_data"].get("target_role") or "Professional"
    industry = session["resume_data"].get("industry") or "General"

    if session.get("mode") in ["transform", "update"] and session.get("original_resume_data"):
        merged_data = merge_resume_data(
            session["original_resume_data"],
            session["resume_data"].get("collected_data", {}),
            mode="update" 
        )
        session["resume_data"]["collected_data"] = merged_data

    enhanced = enhance_resume_content(
        session["resume_data"],
        target_role,
        industry,
        session.get("mode") or "new",
    )

    if not enhanced:
        raise HTTPException(status_code=500, detail="Could not enhance resume content.")

    session["last_generated_resume"] = enhanced
    session["generation_count"] = session.get("generation_count", 0) + 1

    collected_data = session["resume_data"].get("collected_data", {})
    contact = collected_data.get("contact", {}) if isinstance(collected_data.get("contact"), dict) else {}
    contact_info_data = (
        collected_data.get("contact_info", {}) if isinstance(collected_data.get("contact_info"), dict) else {}
    )

    contact_info = {
        "name": (
            contact.get("name")
            or contact_info_data.get("name")
            or collected_data.get("name")
            or enhanced.get("name", "Anonymous")
        ),
        "email": (
            contact.get("email")
            or contact_info_data.get("email")
            or collected_data.get("email")
            or enhanced.get("email", "")
        ),
        "phone": (
            contact.get("phone")
            or contact_info_data.get("phone")
            or collected_data.get("phone")
            or enhanced.get("phone", "")
        ),
        "linkedin": (
            contact.get("linkedin")
            or contact_info_data.get("linkedin")
            or collected_data.get("linkedin")
            or enhanced.get("linkedin", "")
        ),
        "location": (
            contact.get("location")
            or contact_info_data.get("location")
            or collected_data.get("location")
            or enhanced.get("location", "")
        ),
    }

    if not contact_info["name"] or contact_info["name"] == "Anonymous":
        for key in ["full_name", "candidate_name", "person_name"]:
            if enhanced.get(key):
                contact_info["name"] = enhanced[key]
                break

    template_key = (
        request.template_key
        or session.get("selected_template")
        or session.get("ai_suggested_template")
    )

    if template_key not in RESUME_TEMPLATES:
        if target_role and not session.get("ai_suggested_template"):
            recommended, explanation = recommend_template_with_ai(target_role, industry)
            session["ai_suggested_template"] = recommended
            logger.info("Template recommendation: %s - %s", recommended, explanation)
            template_key = recommended
        else:
            template_key = "modern_tech"

    try:
        pdf_buffer = generate_professional_resume_pdf(
            enhanced,
            contact_info,
            target_role,
            template_key,
        )

        filename = f"{contact_info['name'].replace(' ', '_')}_Resume_v{session['generation_count']}.pdf"
        pdf_base64 = base64.b64encode(pdf_buffer.getvalue()).decode("utf-8")

        return GenerateResponse(
            session_id=request.session_id,
            filename=filename,
            template_key=template_key,
            generation_count=session["generation_count"],
            pdf_base64=pdf_base64,
            resume_data=session["resume_data"],
        )
    except Exception as e:
        logger.error(f"PDF Generation Failed: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to generate PDF. Please try again. Error: {str(e)}")

