import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/useAuth";
import { editingAdminRequest, handleEditingAdminError } from "./editingAdminApi";
import "./EditingAdmin.css";

const emptyStats = {
    totalProjects: 0,
    publishedProjects: 0,
    draftProjects: 0,
    showreelEnabled: false,
    showreelTitle: "",
    totalSkills: 0,
    experienceEntries: 0
};

function EditingOverview() {
    const navigate = useNavigate();
    const { token, logout } = useAuth();
    const [stats, setStats] = useState(emptyStats);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let isActive = true;
        Promise.resolve().then(async () => {
            try {
                const result = await editingAdminRequest("/overview", token);
                if (isActive) setStats({ ...emptyStats, ...result.data });
            } catch (fetchError) {
                if (isActive && !handleEditingAdminError(fetchError, navigate, logout)) setError(fetchError.message);
            } finally {
                if (isActive) setLoading(false);
            }
        });
        return () => { isActive = false; };
    }, [logout, navigate, token]);

    const cards = [
        ["Total editing projects", stats.totalProjects],
        ["Published projects", stats.publishedProjects],
        ["Draft projects", stats.draftProjects],
        ["Editing skills", stats.totalSkills],
        ["Experience entries", stats.experienceEntries],
        ["Showreel", stats.showreelEnabled ? "Enabled" : "Disabled"]
    ];

    return (
        <section className="editing-admin editing-admin-section" id="editing-overview">
            <div className="editing-admin-header">
                <div>
                    <span className="editing-admin-eyebrow">EDITING PORTFOLIO</span>
                    <h2>Editing Overview</h2>
                </div>
                <span>{loading ? "Loading..." : `${stats.totalProjects} Projects`}</span>
            </div>
            {error && <p className="editing-admin-error" role="alert">{error}</p>}
            {!loading && !error && (
                <div className="editing-overview-grid">
                    {cards.map(([label, value]) => (
                        <article className="editing-overview-stat" key={label}>
                            <span>{label}</span>
                            <strong>{value}</strong>
                            {label === "Showreel" && stats.showreelTitle && <small>{stats.showreelTitle}</small>}
                        </article>
                    ))}
                </div>
            )}
            <div className="editing-quick-actions">
                <a className="editing-admin-button editing-admin-button-primary" href="#editing-projects-admin">Add New Project</a>
                <a className="editing-admin-button" href="#editing-showreel-admin">Update Showreel</a>
                <a className="editing-admin-button" href="#editing-skills-admin">Add Editing Skill</a>
                <a className="editing-admin-button" href="#editing-profile-admin">Edit About Me</a>
            </div>
        </section>
    );
}

export default EditingOverview;