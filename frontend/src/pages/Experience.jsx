import { useEffect, useState } from "react";
import API_BASE_URL from "../config/api";
import "./Experience.css";

const DATE_FORMATTER = new Intl.DateTimeFormat("en", {
  month: "short",
  year: "numeric",
  timeZone: "UTC"
});

const formatDateRange = (item) => {
  const start = item.startDate ? DATE_FORMATTER.format(new Date(item.startDate)) : "";
  if (item.currentlyWorking) return `${start} – Present`;
  const end = item.endDate ? DATE_FORMATTER.format(new Date(item.endDate)) : "";
  return end ? `${start} – ${end}` : start;
};

const formatYearRange = (item) => {
  if (item.currentlyStudying) return `${item.startYear} – Present`;
  return item.endYear ? `${item.startYear} – ${item.endYear}` : String(item.startYear);
};

function Experience() {
  const [experience, setExperience] = useState([]);
  const [education, setEducation] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    const fetchJourney = async () => {
      try {
        const [expResponse, eduResponse] = await Promise.all([
          fetch(`${API_BASE_URL}/api/experience`, { signal: controller.signal }),
          fetch(`${API_BASE_URL}/api/education`, { signal: controller.signal })
        ]);

        const [expResult, eduResult] = await Promise.all([
          expResponse.json().catch(() => ({})),
          eduResponse.json().catch(() => ({}))
        ]);

        if (!expResponse.ok) {
          throw new Error(expResult.message || "Unable to load experience records.");
        }
        if (!eduResponse.ok) {
          throw new Error(eduResult.message || "Unable to load education records.");
        }

        setExperience(expResult.data || []);
        setEducation(eduResult.data || []);
      } catch (fetchError) {
        if (fetchError.name !== "AbortError") {
          setError(fetchError.message || "Unable to load experience and education.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchJourney();
    return () => controller.abort();
  }, []);

  const hasContent = experience.length > 0 || education.length > 0;

  return (
    <section id="experience" className="experience-section">
      <div className="experience-heading">
        <span className="section-label">04 / MY JOURNEY</span>
        <h2>
          Learning, building,
          <span> growing.</span>
        </h2>
        <p>
          My journey so far in computer science and software development.
        </p>
      </div>

      {loading && (
        <p className="experience-feedback" role="status">
          Loading experience and education...
        </p>
      )}

      {!loading && error && (
        <p className="experience-feedback experience-error" role="alert">
          {error}
        </p>
      )}

      {!loading && !error && !hasContent && (
        <p className="experience-feedback">
          Experience and education details will appear here soon.
        </p>
      )}

      {!loading && !error && hasContent && (
        <div className="experience-groups">
          {experience.length > 0 && (
            <div className="experience-group">
              <div className="experience-group-header">
                <span className="experience-group-kicker">WORK &amp; EXPERIENCE</span>
                <span className="experience-group-count">
                  {experience.length} {experience.length === 1 ? "ROLE" : "ROLES"}
                </span>
              </div>

              <div className="experience-list">
                {experience.map((item, index) => (
                  <article className="experience-item" key={item._id}>
                    <div className="experience-number">
                      {String(index + 1).padStart(2, "0")}
                    </div>

                    <div className="experience-main">
                      <div className="experience-meta">
                        <span className="experience-badge-accent">{item.employmentType}</span>
                        <span className="experience-badge-muted">{formatDateRange(item)}</span>
                        {item.location && (
                          <span className="experience-badge-muted">{item.location}</span>
                        )}
                      </div>

                      <h3>{item.role}</h3>
                      <h4>{item.companyName}</h4>
                      <p>{item.description}</p>

                      {item.technologies?.length > 0 && (
                        <div className="experience-tags">
                          {item.technologies.map((tag) => (
                            <span key={tag}>{tag}</span>
                          ))}
                        </div>
                      )}
                    </div>

                    <span className="experience-icon" aria-hidden="true">↗</span>
                  </article>
                ))}
              </div>
            </div>
          )}

          {education.length > 0 && (
            <div className="experience-group">
              <div className="experience-group-header">
                <span className="experience-group-kicker">EDUCATION</span>
                <span className="experience-group-count">
                  {education.length} {education.length === 1 ? "ENTRY" : "ENTRIES"}
                </span>
              </div>

              <div className="experience-list">
                {education.map((item, index) => (
                  <article className="experience-item" key={item._id}>
                    <div className="experience-number">
                      {String(index + 1).padStart(2, "0")}
                    </div>

                    <div className="experience-main">
                      <div className="experience-meta">
                        <span className="experience-badge-accent">{item.degree}</span>
                        <span className="experience-badge-muted">{formatYearRange(item)}</span>
                        {item.grade && (
                          <span className="experience-badge-muted">Grade: {item.grade}</span>
                        )}
                      </div>

                      <h3>
                        {item.degree}
                        {item.fieldOfStudy ? ` — ${item.fieldOfStudy}` : ""}
                      </h3>
                      <h4>{item.institutionName}</h4>
                      {item.description && <p>{item.description}</p>}
                    </div>

                    <span className="experience-icon" aria-hidden="true">↗</span>
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default Experience;
