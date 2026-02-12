import { Sparkles } from 'lucide-react';
import { TEMPLATE_STYLE_MAP } from '../config/templates';

export default function ResumePreview({ data, template }) {
  if (!data) return null;

  const contact = data.contact || {};
  const name = contact.name || 'Your Name';
  const email = contact.email || '';
  const phone = contact.phone || '';
  const location = contact.location || '';
  const styleKey = template?.style || 'modern';
  const currentTemplate =
    TEMPLATE_STYLE_MAP[styleKey] || TEMPLATE_STYLE_MAP.modern || TEMPLATE_STYLE_MAP.professional;

  // Safety check for template style
  if (!currentTemplate) {
    console.error('Template style not found:', styleKey);
    return <div className="text-red-500">Error loading template style</div>;
  }

  return (
    <div className="animate-fadeIn space-y-6 text-gray-800 transform origin-top scale-[0.97] bg-white p-8 shadow-xl rounded-sm">
      <div className={currentTemplate.headerClass}>
        <h1 className="text-4xl font-bold text-gray-900 mb-2 tracking-tight">{name}</h1>
        {data.target_role && (
          <p className="text-lg text-gray-600 mb-3 font-medium">{data.target_role}</p>
        )}
        <div className="flex flex-wrap justify-center gap-3 text-sm text-gray-600">
          {email && <span className="flex items-center gap-1">{email}</span>}
          {phone && email && <span>•</span>}
          {phone && <span>{phone}</span>}
          {location && (email || phone) && <span>•</span>}
          {location && <span>{location}</span>}
          {contact.linkedin &&
            !contact.linkedin.toLowerCase().includes('not provided') &&
            !contact.linkedin.toLowerCase().includes('none') &&
            (email || phone || location) && <span>•</span>}
          {contact.linkedin &&
            !contact.linkedin.toLowerCase().includes('not provided') &&
            !contact.linkedin.toLowerCase().includes('none') && (
              <span>
                {contact.linkedin.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
              </span>
            )}
        </div>
      </div>

      {data.summary && (
        <section className="animate-fadeIn">
          <h2 className={currentTemplate.sectionClass}>Professional Summary</h2>
          <p className="text-sm leading-relaxed text-gray-700">{data.summary}</p>
        </section>
      )}

      {Array.isArray(data.experience) && data.experience.length > 0 && (
        <section className="animate-fadeIn">
          <h2 className={currentTemplate.sectionClass}>Professional Experience</h2>
          <div className="space-y-4">
            {data.experience.map((exp, idx) => (
              <div key={idx} className="animate-fadeIn">
                <div className="flex justify-between items-start mb-1">
                  <h3 className="font-bold text-gray-900">{exp?.title || 'Job Title'}</h3>
                  <div className="text-right">
                    <span className="text-sm text-gray-600 font-medium">
                      {exp?.duration || exp?.dates || exp?.period ||
                        (exp?.start_date && exp?.end_date ? `${exp.start_date} - ${exp.end_date}` : '') || ''}
                    </span>
                    {exp?.location && <div className="text-xs text-gray-500">{exp.location}</div>}
                  </div>
                </div>
                <p className="text-sm text-gray-600 mb-2 font-medium">{exp?.company || exp?.organization || ''}</p>

                {/* Handle Description with Aliases */}
                {(() => {
                  const rawDesc = exp?.description || exp?.responsibilities || exp?.details || [];
                  // Normalize to array
                  const descArray = Array.isArray(rawDesc) ? rawDesc : [rawDesc].filter(Boolean);

                  if (descArray.length > 0) {
                    return (
                      <ul className="text-sm text-gray-700 space-y-1.5 ml-4">
                        {descArray.map((desc, i) => (
                          <li key={i} className="list-disc leading-relaxed">
                            {typeof desc === 'string' ? desc : String(desc)}
                          </li>
                        ))}
                      </ul>
                    );
                  }
                  return null;
                })()}

              </div>
            ))}
          </div>
        </section>
      )}

      {Array.isArray(data.education) && data.education.length > 0 && (
        <section className="animate-fadeIn">
          <h2 className={currentTemplate.sectionClass}>Education</h2>
          <div className="space-y-3">
            {data.education.map((edu, idx) => (
              <div key={idx} className="animate-fadeIn">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-gray-900">{edu?.degree || 'Degree'}</h3>
                    <p className="text-sm text-gray-600 font-medium">
                      {edu?.institution || edu?.school || edu?.university || ''}
                      {edu?.location ? `, ${edu.location}` : ''}
                    </p>
                    {edu?.gpa && <p className="text-sm text-gray-600">GPA: {edu.gpa}</p>}
                    {(edu?.details || edu?.highlights || edu?.relevant_coursework) && (
                      <p className="text-sm text-gray-700 mt-1">
                        {Array.isArray(edu.details || edu.highlights || edu.relevant_coursework)
                          ? (edu.details || edu.highlights || edu.relevant_coursework).join(' | ')
                          : String(edu.details || edu.highlights || edu.relevant_coursework)}
                      </p>
                    )}
                  </div>
                  <span className="text-sm text-gray-600 font-medium">
                    {edu?.year || edu?.dates || edu?.duration || edu?.graduation_date || ''}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {(data.skills?.length > 0 || Object.keys(data.technical_skills || {}).length > 0) && (
        <section className="animate-fadeIn">
          <h2 className={currentTemplate.sectionClass}>Technical Skills</h2>
          {data.technical_skills && Object.keys(data.technical_skills).length > 0 && (
            <div className="space-y-2">
              {Object.entries(data.technical_skills).map(([category, skills], idx) => (
                Array.isArray(skills) && skills.length > 0 && (
                  <div key={idx} className="text-sm">
                    <span className="font-bold text-gray-900">{category}:</span>{' '}
                    <span className="text-gray-700">{skills.join(', ')}</span>
                  </div>
                )
              ))}
            </div>
          )}
          {Array.isArray(data.skills) && data.skills.length > 0 && !Object.keys(data.technical_skills || {}).length && (
            <p className="text-sm text-gray-700">{data.skills.join(' • ')}</p>
          )}
        </section>
      )}

      {Array.isArray(data.projects) && data.projects.length > 0 && (
        <section className="animate-fadeIn">
          <h2 className={currentTemplate.sectionClass}>Projects</h2>
          <div className="space-y-3">
            {data.projects.map((proj, idx) => (
              <div key={idx} className="animate-fadeIn">
                <h3 className="font-bold text-gray-900">{proj?.title || proj?.name || 'Project'}</h3>
                <p className="text-sm text-gray-700 mt-1 leading-relaxed">{proj?.description || ''}</p>
                {(proj?.technologies || proj?.tech_stack) && (
                  <p className="text-sm text-gray-600 mt-1 italic">
                    Technologies: {Array.isArray(proj.technologies)
                      ? proj.technologies.join(', ')
                      : String(proj.technologies || proj.tech_stack).replace(/[\[\]"']/g, '')}
                  </p>
                )}
                {(proj?.link || proj?.url) && (
                  <p className="text-sm text-gray-600 mt-0.5 italic">
                    Link: <a href={proj.link || proj.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">{proj.link || proj.url}</a>
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {(Array.isArray(data.certifications) ? data.certifications : data.certifications ? [data.certifications] : []).length > 0 && (
        <section className="animate-fadeIn">
          <h2 className={currentTemplate.sectionClass}>Certifications</h2>
          <div className="space-y-2">
            {(Array.isArray(data.certifications) ? data.certifications : [data.certifications]).map((cert, idx) => (
              <div key={idx} className="text-sm">
                {typeof cert === 'string' ? (
                  <div className="font-medium text-gray-900">• {cert}</div>
                ) : (
                  <div className="flex justify-between">
                    <span className="font-bold text-gray-900">{cert?.name || String(cert)}</span>
                    <span className="text-gray-600">{cert?.date || ''}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {(Array.isArray(data.achievements) ? data.achievements : data.achievements ? [data.achievements] : []).length > 0 && (
        <section className="animate-fadeIn">
          <h2 className={currentTemplate.sectionClass}>Achievements</h2>
          <ul className="text-sm text-gray-700 space-y-1.5 ml-4">
            {(Array.isArray(data.achievements) ? data.achievements : [data.achievements]).map((ach, idx) => (
              <li key={idx} className="list-disc leading-relaxed">
                {typeof ach === 'string' ? ach : String(ach)}
              </li>
            ))}
          </ul>
        </section>
      )}

      {(Array.isArray(data.extra_curricular_activities) ? data.extra_curricular_activities : data.extra_curricular_activities ? [data.extra_curricular_activities] : []).length > 0 && (
        <section className="animate-fadeIn">
          <h2 className={currentTemplate.sectionClass}>Extra Curricular Activities</h2>
          <ul className="text-sm text-gray-700 space-y-1.5 ml-4">
            {(Array.isArray(data.extra_curricular_activities) ? data.extra_curricular_activities : [data.extra_curricular_activities]).map((activity, idx) => (
              <li key={idx} className="list-disc leading-relaxed">
                {typeof activity === 'string' ? activity : String(activity)}
              </li>
            ))}
          </ul>
        </section>
      )}

      {Array.isArray(data.custom_sections) && data.custom_sections.length > 0 && (
        <div className="space-y-6">
          {data.custom_sections.map((section, idx) => (
            section.title && section.items && (
              <section key={idx} className="animate-fadeIn">
                <h2 className={currentTemplate.sectionClass}>{section.title}</h2>
                <ul className="text-sm text-gray-700 space-y-1.5 ml-4">
                  {Array.isArray(section.items) ? (
                    section.items.map((item, i) => (
                      <li key={i} className="list-disc leading-relaxed">
                        {item}
                      </li>
                    ))
                  ) : (
                    <li className="list-disc leading-relaxed">{section.items}</li>
                  )}
                </ul>
              </section>
            )
          ))}
        </div>
      )}

      {!data.summary && (!data.experience || data.experience.length === 0) && (
        <div className="text-center py-16 text-gray-400">
          <div className="mb-4">
            <Sparkles className="w-16 h-16 mx-auto text-gray-300" />
          </div>
          <p className="text-xl mb-2 font-medium">Start chatting to build your resume!</p>
          <p className="text-sm">
            Your resume will appear here in real-time as you provide information
          </p>
        </div>
      )}
    </div>
  );
}

