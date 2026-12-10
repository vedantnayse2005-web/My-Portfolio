import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import API_BASE_URL from "../../config/api";
import { useAuth } from "../../context/useAuth";
import "./ExperienceManagement.css";

const EMPLOYMENT_TYPES = [
    "Full-time",
    "Part-time",
    "Internship",
    "Freelance",
    "Contract",
    "Project",
    "Other"
];

const emptyExperienceForm = {
    companyName: "",
    role: "",
    employmentType: "Full-time",
    location: "",
    startDate: "",
    endDate: "",
    currentlyWorking: false,
    description: "",
    technologies: "",
    displayOrder: 1,
    published: false
};

const emptyEducationForm = {
    institutionName: "",
    degree: "",
    fieldOfStudy: "",
    startYear: "",
    endYear: "",
    currentlyStudying: false,
    grade: "",
    description: "",
    displayOrder: 1,
    published: false
};

const sortExperience = (items) =>
    [...items].sort(
        (a, b) =>
            Number(a.displayOrder) - Number(b.displayOrder) ||
            new Date(b.startDate) - new Date(a.startDate) ||
            String(a._id).localeCompare(String(b._id))
    );

const sortEducation = (items) =>
    [...items].sort(
        (a, b) =>
            Number(a.displayOrder) - Number(b.displayOrder) ||
            Number(b.startYear) - Number(a.startYear) ||
            String(a._id).localeCompare(String(b._id))
    );

const formatDateShort = (value) => {
    if (!value) return "";
    return new Date(value).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        timeZone: "UTC"
    });
};

function ExperienceManagement() {
    const navigate = useNavigate();
    const { token, logout } = useAuth();
    const [activeTab, setActiveTab] = useState("experience");

    const [experienceList, setExperienceList] = useState([]);
    const [educationList, setEducationList] = useState([]);
    const [loading, setLoading] = useState(true);

    const [expForm, setExpForm] = useState(emptyExperienceForm);
    const [editingExpId, setEditingExpId] = useState(null);
    const [savingExp, setSavingExp] = useState(false);
    const [expError, setExpError] = useState("");
    const [expStatus, setExpStatus] = useState("");

    const [eduForm, setEduForm] = useState(emptyEducationForm);
    const [editingEduId, setEditingEduId] = useState(null);
    const [savingEdu, setSavingEdu] = useState(false);
    const [eduError, setEduError] = useState("");
    const [eduStatus, setEduStatus] = useState("");

    useEffect(() => {
        let isActive = true;

        const fetchAll = async () => {
            try {
                const [expResponse, eduResponse] = await Promise.all([
                    fetch(`${API_BASE_URL}/api/experience/admin`, {
                        headers: { Authorization: `Bearer ${token}` }
                    }),
                    fetch(`${API_BASE_URL}/api/education/admin`, {
                        headers: { Authorization: `Bearer ${token}` }
                    })
                ]);

                if (!isActive) return;

                if (expResponse.status === 401 || eduResponse.status === 401) {
                    logout();
                    navigate("/admin/login", { replace: true });
                    return;
                }

                const [expResult, eduResult] = await Promise.all([
                    expResponse.json().catch(() => ({})),
                    eduResponse.json().catch(() => ({}))
                ]);

                if (!expResponse.ok) {
                    throw new Error(expResult.message || "Unable to fetch experience records.");
                }
                if (!eduResponse.ok) {
                    throw new Error(eduResult.message || "Unable to fetch education records.");
                }

                setExperienceList(sortExperience(expResult.data || []));
                setEducationList(sortEducation(eduResult.data || []));
            } catch (fetchError) {
                if (isActive) {
                    setExpError(fetchError.message);
                    setEduError(fetchError.message);
                }
            } finally {
                if (isActive) setLoading(false);
            }
        };

        Promise.resolve().then(() => {
            if (isActive) fetchAll();
        });

        return () => {
            isActive = false;
        };
    }, [logout, navigate, token]);

    const handleUnauthorized = () => {
        logout();
        navigate("/admin/login", { replace: true });
    };

    const handleExpFieldChange = (event) => {
        const { name, value, checked, type } = event.target;
        setExpForm((current) => ({
            ...current,
            [name]: type === "checkbox" ? checked : value,
            ...(name === "currentlyWorking" && checked ? { endDate: "" } : {})
        }));
        setExpError("");
        setExpStatus("");
    };

    const resetExpForm = () => {
        setEditingExpId(null);
        setExpForm(emptyExperienceForm);
    };

    const handleExpSubmit = async (event) => {
        event.preventDefault();
        setExpError("");
        setExpStatus("");

        const companyName = expForm.companyName.trim();
        const role = expForm.role.trim();
        const description = expForm.description.trim();
        const displayOrder = Number(expForm.displayOrder);

        if (!companyName || !role || !expForm.startDate || !description) {
            setExpError("Company name, role, start date, and description are required.");
            return;
        }
        if (!expForm.currentlyWorking && !expForm.endDate) {
            setExpError("Provide an end date or mark this role as currently working.");
            return;
        }
        if (!expForm.currentlyWorking && new Date(expForm.endDate) < new Date(expForm.startDate)) {
            setExpError("End date cannot be earlier than start date.");
            return;
        }
        if (!Number.isInteger(displayOrder) || displayOrder < 1 || displayOrder > 10000) {
            setExpError("Display order must be a whole number between 1 and 10000.");
            return;
        }

        setSavingExp(true);
        try {
            const payload = {
                companyName,
                role,
                employmentType: expForm.employmentType,
                location: expForm.location.trim(),
                startDate: expForm.startDate,
                endDate: expForm.currentlyWorking ? null : expForm.endDate,
                currentlyWorking: Boolean(expForm.currentlyWorking),
                description,
                technologies: expForm.technologies
                    .split(",")
                    .map((item) => item.trim())
                    .filter(Boolean),
                displayOrder,
                published: Boolean(expForm.published)
            };

            const response = await fetch(
                editingExpId
                    ? `${API_BASE_URL}/api/experience/${editingExpId}`
                    : `${API_BASE_URL}/api/experience`,
                {
                    method: editingExpId ? "PUT" : "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify(payload)
                }
            );
            const result = await response.json().catch(() => ({}));

            if (response.status === 401) {
                handleUnauthorized();
                return;
            }
            if (!response.ok) {
                throw new Error(result.message || "Unable to save experience record.");
            }

            setExperienceList((current) =>
                sortExperience(
                    editingExpId
                        ? current.map((item) => (item._id === editingExpId ? result.data : item))
                        : [...current, result.data]
                )
            );
            setExpStatus(result.message || "Experience record saved.");
            resetExpForm();
        } catch (saveError) {
            setExpError(saveError.message);
        } finally {
            setSavingExp(false);
        }
    };

    const handleEditExp = (item) => {
        setActiveTab("experience");
        setEditingExpId(item._id);
        setExpForm({
            companyName: item.companyName || "",
            role: item.role || "",
            employmentType: item.employmentType || "Full-time",
            location: item.location || "",
            startDate: item.startDate ? new Date(item.startDate).toISOString().slice(0, 10) : "",
            endDate: item.endDate ? new Date(item.endDate).toISOString().slice(0, 10) : "",
            currentlyWorking: Boolean(item.currentlyWorking),
            description: item.description || "",
            technologies: (item.technologies || []).join(", "),
            displayOrder: item.displayOrder ?? 1,
            published: Boolean(item.published)
        });
        setExpError("");
        setExpStatus("");
        document.getElementById("developer-experience")?.scrollIntoView({ behavior: "smooth" });
    };

    const handleToggleExpPublish = async (item) => {
        setExpError("");
        setExpStatus("");
        try {
            const response = await fetch(`${API_BASE_URL}/api/experience/${item._id}/publish`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ published: !item.published })
            });
            const result = await response.json().catch(() => ({}));
            if (response.status === 401) {
                handleUnauthorized();
                return;
            }
            if (!response.ok) {
                throw new Error(result.message || "Unable to update publication status.");
            }
            setExperienceList((current) =>
                sortExperience(current.map((entry) => (entry._id === item._id ? result.data : entry)))
            );
            setExpStatus(result.message);
        } catch (publishError) {
            setExpError(publishError.message);
        }
    };

    const handleDeleteExp = async (item) => {
        if (!window.confirm(`Delete “${item.role}” at ${item.companyName}?`)) return;
        setExpError("");
        setExpStatus("");
        try {
            const response = await fetch(`${API_BASE_URL}/api/experience/${item._id}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });
            const result = await response.json().catch(() => ({}));
            if (response.status === 401) {
                handleUnauthorized();
                return;
            }
            if (!response.ok) {
                throw new Error(result.message || "Unable to delete experience record.");
            }
            setExperienceList((current) => current.filter((entry) => entry._id !== item._id));
            setExpStatus(result.message);
            if (editingExpId === item._id) resetExpForm();
        } catch (deleteError) {
            setExpError(deleteError.message);
        }
    };

    const handleEduFieldChange = (event) => {
        const { name, value, checked, type } = event.target;
        setEduForm((current) => ({
            ...current,
            [name]: type === "checkbox" ? checked : value,
            ...(name === "currentlyStudying" && checked ? { endYear: "" } : {})
        }));
        setEduError("");
        setEduStatus("");
    };

    const resetEduForm = () => {
        setEditingEduId(null);
        setEduForm(emptyEducationForm);
    };

    const handleEduSubmit = async (event) => {
        event.preventDefault();
        setEduError("");
        setEduStatus("");

        const institutionName = eduForm.institutionName.trim();
        const degree = eduForm.degree.trim();
        const fieldOfStudy = eduForm.fieldOfStudy.trim();
        const startYear = Number(eduForm.startYear);
        const endYear = eduForm.currentlyStudying ? null : Number(eduForm.endYear);
        const displayOrder = Number(eduForm.displayOrder);

        if (!institutionName || !degree || !fieldOfStudy || !eduForm.startYear) {
            setEduError("Institution name, degree, field of study, and start year are required.");
            return;
        }
        if (!Number.isInteger(startYear) || startYear < 1950 || startYear > 2100) {
            setEduError("Start year must be a whole year between 1950 and 2100.");
            return;
        }
        if (!eduForm.currentlyStudying) {
            if (!eduForm.endYear || !Number.isInteger(endYear) || endYear < 1950 || endYear > 2100) {
                setEduError("End year must be between 1950 and 2100, or mark as currently studying.");
                return;
            }
            if (endYear < startYear) {
                setEduError("End year cannot be earlier than start year.");
                return;
            }
        }
        if (!Number.isInteger(displayOrder) || displayOrder < 1 || displayOrder > 10000) {
            setEduError("Display order must be a whole number between 1 and 10000.");
            return;
        }

        setSavingEdu(true);
        try {
            const payload = {
                institutionName,
                degree,
                fieldOfStudy,
                startYear,
                endYear,
                currentlyStudying: Boolean(eduForm.currentlyStudying),
                grade: eduForm.grade.trim(),
                description: eduForm.description.trim(),
                displayOrder,
                published: Boolean(eduForm.published)
            };

            const response = await fetch(
                editingEduId
                    ? `${API_BASE_URL}/api/education/${editingEduId}`
                    : `${API_BASE_URL}/api/education`,
                {
                    method: editingEduId ? "PUT" : "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify(payload)
                }
            );
            const result = await response.json().catch(() => ({}));

            if (response.status === 401) {
                handleUnauthorized();
                return;
            }
            if (!response.ok) {
                throw new Error(result.message || "Unable to save education record.");
            }

            setEducationList((current) =>
                sortEducation(
                    editingEduId
                        ? current.map((item) => (item._id === editingEduId ? result.data : item))
                        : [...current, result.data]
                )
            );
            setEduStatus(result.message || "Education record saved.");
            resetEduForm();
        } catch (saveError) {
            setEduError(saveError.message);
        } finally {
            setSavingEdu(false);
        }
    };

    const handleEditEdu = (item) => {
        setActiveTab("education");
        setEditingEduId(item._id);
        setEduForm({
            institutionName: item.institutionName || "",
            degree: item.degree || "",
            fieldOfStudy: item.fieldOfStudy || "",
            startYear: item.startYear ?? "",
            endYear: item.endYear ?? "",
            currentlyStudying: Boolean(item.currentlyStudying),
            grade: item.grade || "",
            description: item.description || "",
            displayOrder: item.displayOrder ?? 1,
            published: Boolean(item.published)
        });
        setEduError("");
        setEduStatus("");
        document.getElementById("developer-experience")?.scrollIntoView({ behavior: "smooth" });
    };

    const handleToggleEduPublish = async (item) => {
        setEduError("");
        setEduStatus("");
        try {
            const response = await fetch(`${API_BASE_URL}/api/education/${item._id}/publish`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ published: !item.published })
            });
            const result = await response.json().catch(() => ({}));
            if (response.status === 401) {
                handleUnauthorized();
                return;
            }
            if (!response.ok) {
                throw new Error(result.message || "Unable to update publication status.");
            }
            setEducationList((current) =>
                sortEducation(current.map((entry) => (entry._id === item._id ? result.data : entry)))
            );
            setEduStatus(result.message);
        } catch (publishError) {
            setEduError(publishError.message);
        }
    };

    const handleDeleteEdu = async (item) => {
        if (!window.confirm(`Delete “${item.degree}” at ${item.institutionName}?`)) return;
        setEduError("");
        setEduStatus("");
        try {
            const response = await fetch(`${API_BASE_URL}/api/education/${item._id}`, {
                method: "DELETE",
                headers: { Authorization: `Bearer ${token}` }
            });
            const result = await response.json().catch(() => ({}));
            if (response.status === 401) {
                handleUnauthorized();
                return;
            }
            if (!response.ok) {
                throw new Error(result.message || "Unable to delete education record.");
            }
            setEducationList((current) => current.filter((entry) => entry._id !== item._id));
            setEduStatus(result.message);
            if (editingEduId === item._id) resetEduForm();
        } catch (deleteError) {
            setEduError(deleteError.message);
        }
    };

    return (
        <section className="admin-content experience-admin-section" id="developer-experience">
            <div className="messages-heading">
                <h2>Experience &amp; Education</h2>
                <span>
                    {experienceList.length} Experience · {educationList.length} Education
                </span>
            </div>

            <div className="experience-admin-tabs" role="tablist" aria-label="Experience and Education sections">
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "experience"}
                    className={`experience-admin-tab ${activeTab === "experience" ? "active" : ""}`}
                    onClick={() => setActiveTab("experience")}
                >
                    Work Experience ({experienceList.length})
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "education"}
                    className={`experience-admin-tab ${activeTab === "education" ? "active" : ""}`}
                    onClick={() => setActiveTab("education")}
                >
                    Education ({educationList.length})
                </button>
            </div>

            {activeTab === "experience" && (
                <div role="tabpanel" aria-label="Work Experience Management">
                    <form className="experience-admin-form" onSubmit={handleExpSubmit}>
                        <label>
                            Company / Organization name
                            <input
                                name="companyName"
                                value={expForm.companyName}
                                maxLength={160}
                                onChange={handleExpFieldChange}
                                required
                            />
                        </label>
                        <label>
                            Job title / role
                            <input
                                name="role"
                                value={expForm.role}
                                maxLength={160}
                                onChange={handleExpFieldChange}
                                required
                            />
                        </label>
                        <label>
                            Employment type
                            <select
                                name="employmentType"
                                value={expForm.employmentType}
                                onChange={handleExpFieldChange}
                            >
                                {EMPLOYMENT_TYPES.map((type) => (
                                    <option key={type} value={type}>{type}</option>
                                ))}
                            </select>
                        </label>
                        <label>
                            Location (optional)
                            <input
                                name="location"
                                value={expForm.location}
                                maxLength={160}
                                placeholder="Remote / Pune, India"
                                onChange={handleExpFieldChange}
                            />
                        </label>
                        <label>
                            Start date
                            <input
                                name="startDate"
                                type="date"
                                value={expForm.startDate}
                                onChange={handleExpFieldChange}
                                required
                            />
                        </label>
                        <label>
                            End date
                            <input
                                name="endDate"
                                type="date"
                                value={expForm.endDate}
                                onChange={handleExpFieldChange}
                                disabled={expForm.currentlyWorking}
                                required={!expForm.currentlyWorking}
                            />
                        </label>
                        <label>
                            Technologies used (comma-separated)
                            <input
                                name="technologies"
                                value={expForm.technologies}
                                placeholder="React, Node.js, MongoDB"
                                onChange={handleExpFieldChange}
                            />
                        </label>
                        <label>
                            Display order
                            <input
                                name="displayOrder"
                                type="number"
                                min="1"
                                max="10000"
                                step="1"
                                value={expForm.displayOrder}
                                onChange={handleExpFieldChange}
                                required
                            />
                        </label>
                        <label className="experience-admin-checkbox">
                            <input
                                name="currentlyWorking"
                                type="checkbox"
                                checked={expForm.currentlyWorking}
                                onChange={handleExpFieldChange}
                            />
                            Currently working here
                        </label>
                        <label className="experience-admin-checkbox">
                            <input
                                name="published"
                                type="checkbox"
                                checked={expForm.published}
                                onChange={handleExpFieldChange}
                            />
                            Publish on portfolio
                        </label>
                        <label className="experience-admin-wide">
                            Description
                            <textarea
                                name="description"
                                rows="4"
                                maxLength={3000}
                                value={expForm.description}
                                onChange={handleExpFieldChange}
                                required
                            />
                        </label>

                        {expError && <p className="admin-error experience-admin-wide" role="alert">{expError}</p>}
                        {expStatus && <p className="experience-admin-status experience-admin-wide" role="status">{expStatus}</p>}

                        <div className="experience-admin-actions experience-admin-wide">
                            <button className="refresh-btn" type="submit" disabled={savingExp}>
                                {savingExp ? "Saving..." : editingExpId ? "Save Experience" : "Add Experience"}
                            </button>
                            {editingExpId && (
                                <button className="cancel-project-btn" type="button" onClick={resetExpForm}>
                                    Cancel
                                </button>
                            )}
                        </div>
                    </form>

                    {loading && <p>Loading experience records...</p>}
                    {!loading && experienceList.length === 0 && (
                        <p>No developer experience records added yet.</p>
                    )}

                    <div className="experience-admin-list">
                        {experienceList.map((item) => (
                            <article className="experience-admin-item" key={item._id}>
                                <div className="experience-admin-item-copy">
                                    <h3>{item.role}</h3>
                                    <p>
                                        {item.companyName} · {item.employmentType}
                                        {item.location ? ` · ${item.location}` : ""}
                                    </p>
                                    <p>
                                        {formatDateShort(item.startDate)} –{" "}
                                        {item.currentlyWorking ? "Present" : formatDateShort(item.endDate)} · Order {item.displayOrder}
                                    </p>
                                    <p>{item.description}</p>
                                    {item.technologies?.length > 0 && (
                                        <p><strong>Technologies:</strong> {item.technologies.join(", ")}</p>
                                    )}
                                </div>
                                <div className="experience-admin-item-actions">
                                    <span className={item.published ? "published" : "unpublished"}>
                                        {item.published ? "Published" : "Draft"}
                                    </span>
                                    <button
                                        className="edit-project-btn"
                                        type="button"
                                        onClick={() => handleEditExp(item)}
                                    >
                                        Edit
                                    </button>
                                    <button
                                        className="read-toggle-btn"
                                        type="button"
                                        onClick={() => handleToggleExpPublish(item)}
                                    >
                                        {item.published ? "Unpublish" : "Publish"}
                                    </button>
                                    <button
                                        className="delete-message-btn"
                                        type="button"
                                        onClick={() => handleDeleteExp(item)}
                                    >
                                        Delete
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                </div>
            )}

            {activeTab === "education" && (
                <div role="tabpanel" aria-label="Education Management">
                    <form className="experience-admin-form" onSubmit={handleEduSubmit}>
                        <label className="experience-admin-wide">
                            Institution name
                            <input
                                name="institutionName"
                                value={eduForm.institutionName}
                                maxLength={180}
                                onChange={handleEduFieldChange}
                                required
                            />
                        </label>
                        <label>
                            Degree
                            <input
                                name="degree"
                                value={eduForm.degree}
                                maxLength={160}
                                placeholder="B.Tech"
                                onChange={handleEduFieldChange}
                                required
                            />
                        </label>
                        <label>
                            Field of study
                            <input
                                name="fieldOfStudy"
                                value={eduForm.fieldOfStudy}
                                maxLength={160}
                                placeholder="Computer Science Engineering"
                                onChange={handleEduFieldChange}
                                required
                            />
                        </label>
                        <label>
                            Start year
                            <input
                                name="startYear"
                                type="number"
                                min="1950"
                                max="2100"
                                step="1"
                                value={eduForm.startYear}
                                onChange={handleEduFieldChange}
                                required
                            />
                        </label>
                        <label>
                            End year
                            <input
                                name="endYear"
                                type="number"
                                min="1950"
                                max="2100"
                                step="1"
                                value={eduForm.endYear}
                                onChange={handleEduFieldChange}
                                disabled={eduForm.currentlyStudying}
                                required={!eduForm.currentlyStudying}
                            />
                        </label>
                        <label>
                            Grade / CGPA (optional)
                            <input
                                name="grade"
                                value={eduForm.grade}
                                maxLength={60}
                                placeholder="8.5 CGPA"
                                onChange={handleEduFieldChange}
                            />
                        </label>
                        <label>
                            Display order
                            <input
                                name="displayOrder"
                                type="number"
                                min="1"
                                max="10000"
                                step="1"
                                value={eduForm.displayOrder}
                                onChange={handleEduFieldChange}
                                required
                            />
                        </label>
                        <label className="experience-admin-checkbox">
                            <input
                                name="currentlyStudying"
                                type="checkbox"
                                checked={eduForm.currentlyStudying}
                                onChange={handleEduFieldChange}
                            />
                            Currently studying here
                        </label>
                        <label className="experience-admin-checkbox">
                            <input
                                name="published"
                                type="checkbox"
                                checked={eduForm.published}
                                onChange={handleEduFieldChange}
                            />
                            Publish on portfolio
                        </label>
                        <label className="experience-admin-wide">
                            Description (optional)
                            <textarea
                                name="description"
                                rows="4"
                                maxLength={3000}
                                value={eduForm.description}
                                onChange={handleEduFieldChange}
                            />
                        </label>

                        {eduError && <p className="admin-error experience-admin-wide" role="alert">{eduError}</p>}
                        {eduStatus && <p className="experience-admin-status experience-admin-wide" role="status">{eduStatus}</p>}

                        <div className="experience-admin-actions experience-admin-wide">
                            <button className="refresh-btn" type="submit" disabled={savingEdu}>
                                {savingEdu ? "Saving..." : editingEduId ? "Save Education" : "Add Education"}
                            </button>
                            {editingEduId && (
                                <button className="cancel-project-btn" type="button" onClick={resetEduForm}>
                                    Cancel
                                </button>
                            )}
                        </div>
                    </form>

                    {loading && <p>Loading education records...</p>}
                    {!loading && educationList.length === 0 && (
                        <p>No education records added yet.</p>
                    )}

                    <div className="experience-admin-list">
                        {educationList.map((item) => (
                            <article className="experience-admin-item" key={item._id}>
                                <div className="experience-admin-item-copy">
                                    <h3>{item.degree} — {item.fieldOfStudy}</h3>
                                    <p>{item.institutionName}</p>
                                    <p>
                                        {item.startYear} – {item.currentlyStudying ? "Present" : item.endYear}
                                        {item.grade ? ` · Grade: ${item.grade}` : ""} · Order {item.displayOrder}
                                    </p>
                                    {item.description && <p>{item.description}</p>}
                                </div>
                                <div className="experience-admin-item-actions">
                                    <span className={item.published ? "published" : "unpublished"}>
                                        {item.published ? "Published" : "Draft"}
                                    </span>
                                    <button
                                        className="edit-project-btn"
                                        type="button"
                                        onClick={() => handleEditEdu(item)}
                                    >
                                        Edit
                                    </button>
                                    <button
                                        className="read-toggle-btn"
                                        type="button"
                                        onClick={() => handleToggleEduPublish(item)}
                                    >
                                        {item.published ? "Unpublish" : "Publish"}
                                    </button>
                                    <button
                                        className="delete-message-btn"
                                        type="button"
                                        onClick={() => handleDeleteEdu(item)}
                                    >
                                        Delete
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                </div>
            )}
        </section>
    );
}

export default ExperienceManagement;
