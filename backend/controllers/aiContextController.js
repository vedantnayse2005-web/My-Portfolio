const About = require("../models/About");
const Project = require("../models/Project");
const Skill = require("../models/Skill");
const Experience = require("../models/Experience");
const Education = require("../models/Education");
const Certificate = require("../models/Certificate");

const MAX_VISITOR_MESSAGE_LENGTH = 1000;
const AI_REQUEST_TIMEOUT_MS = 25000;

const formatIsoDate = (value) => {
    if (!value) return null;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
};

const fetchSanitizedPortfolioContext = async () => {
    const [
        aboutDoc,
        projectDocs,
        skillDocs,
        experienceDocs,
        educationDocs,
        certificateDocs
    ] = await Promise.all([
        About.findOne({ key: "primary" })
            .select("-_id heading shortIntroduction professionalBiography educationDetails careerGoals additionalInformation")
            .lean(),
        Project.find()
            .sort({ createdAt: -1 })
            .select("-_id title description technologies githubLink liveDemoLink createdAt")
            .lean(),
        Skill.find({ isActive: true })
            .sort({ displayOrder: 1, category: 1, name: 1 })
            .select("-_id name category proficiencyLevel displayOrder")
            .lean(),
        Experience.find({ published: true })
            .sort({ displayOrder: 1, startDate: -1 })
            .select("-_id companyName role employmentType location startDate endDate currentlyWorking description technologies displayOrder")
            .lean(),
        Education.find({ published: true })
            .sort({ displayOrder: 1, startYear: -1 })
            .select("-_id institutionName degree fieldOfStudy startYear endYear currentlyStudying grade description displayOrder")
            .lean(),
        Certificate.find({ published: true })
            .sort({ issueDate: -1, createdAt: -1 })
            .select("-_id title issuer issueDate category description")
            .lean()
    ]);

    const about = aboutDoc
        ? {
            heading: aboutDoc.heading || "",
            shortIntroduction: aboutDoc.shortIntroduction || "",
            professionalBiography: aboutDoc.professionalBiography || "",
            educationDetails: aboutDoc.educationDetails || "",
            careerGoals: aboutDoc.careerGoals || "",
            additionalInformation: aboutDoc.additionalInformation || ""
        }
        : {};

    const projects = (projectDocs || []).map((project) => ({
        title: project.title,
        description: project.description,
        technologies: Array.isArray(project.technologies) ? project.technologies : [],
        githubLink: project.githubLink || "",
        liveDemoLink: project.liveDemoLink || "",
        createdAt: formatIsoDate(project.createdAt)
    }));

    const skills = (skillDocs || []).map((skill) => ({
        name: skill.name,
        category: skill.category,
        ...(skill.proficiencyLevel ? { proficiencyLevel: skill.proficiencyLevel } : {}),
        displayOrder: skill.displayOrder
    }));

    const experience = (experienceDocs || []).map((entry) => ({
        companyName: entry.companyName,
        role: entry.role,
        employmentType: entry.employmentType,
        location: entry.location || "",
        startDate: formatIsoDate(entry.startDate),
        endDate: formatIsoDate(entry.endDate),
        currentlyWorking: Boolean(entry.currentlyWorking),
        description: entry.description,
        technologies: Array.isArray(entry.technologies) ? entry.technologies : [],
        displayOrder: entry.displayOrder
    }));

    const education = (educationDocs || []).map((entry) => ({
        institutionName: entry.institutionName,
        degree: entry.degree,
        fieldOfStudy: entry.fieldOfStudy,
        startYear: entry.startYear,
        endYear: entry.endYear ?? null,
        currentlyStudying: Boolean(entry.currentlyStudying),
        grade: entry.grade || "",
        description: entry.description || "",
        displayOrder: entry.displayOrder
    }));

    const certificates = (certificateDocs || []).map((certificate) => ({
        title: certificate.title,
        issuer: certificate.issuer,
        issueDate: formatIsoDate(certificate.issueDate),
        category: certificate.category || "Other",
        description: certificate.description || ""
    }));

    return {
        about,
        projects,
        skills,
        experience,
        education,
        certificates
    };
};

const getAiContext = async (req, res) => {
    try {
        const context = await fetchSanitizedPortfolioContext();
        return res.status(200).json({
            success: true,
            context
        });
    } catch (error) {
        console.error("Fetch AI Context Error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to fetch portfolio context."
        });
    }
};

const getValidatedAiServiceUrl = () => {
    const rawUrl = (process.env.AI_SERVICE_URL || "http://127.0.0.1:8000").trim().replace(/\/$/, "");
    try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
            return "";
        }
        return parsed.origin;
    } catch {
        return "";
    }
};

const chatWithAi = async (req, res) => {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body) || typeof body.message !== "string") {
        return res.status(400).json({
            success: false,
            message: "Message must be provided as text."
        });
    }

    const cleanMessage = body.message.trim();
    if (!cleanMessage) {
        return res.status(400).json({
            success: false,
            message: "Please enter a message."
        });
    }

    if (cleanMessage.length > MAX_VISITOR_MESSAGE_LENGTH) {
        return res.status(400).json({
            success: false,
            message: `Message must be ${MAX_VISITOR_MESSAGE_LENGTH} characters or fewer.`
        });
    }

    const aiServiceUrl = getValidatedAiServiceUrl();
    const aiServiceSecret = (process.env.AI_SERVICE_SECRET || "").trim();

    if (!aiServiceUrl || !aiServiceSecret) {
        console.error("AI chat configuration error: AI_SERVICE_URL or AI_SERVICE_SECRET is missing or invalid.");
        return res.status(503).json({
            success: false,
            message: "AI assistant is currently unavailable."
        });
    }

    let context;
    try {
        context = await fetchSanitizedPortfolioContext();
    } catch (error) {
        console.error("AI Context Retrieval Error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load portfolio context right now."
        });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), AI_REQUEST_TIMEOUT_MS);

    try {
        const aiResponse = await fetch(`${aiServiceUrl}/chat`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-AI-Service-Secret": aiServiceSecret
            },
            body: JSON.stringify({
                message: cleanMessage,
                context
            }),
            signal: controller.signal
        });

        const aiResult = await aiResponse.json().catch(() => ({}));

        if (!aiResponse.ok || !aiResult.success || typeof aiResult.reply !== "string") {
            const upstreamStatus = aiResponse.status;
            console.error(`Python AI Service returned status ${upstreamStatus}.`);

            if (upstreamStatus === 400 || upstreamStatus === 422) {
                return res.status(400).json({
                    success: false,
                    message: aiResult.message || "Invalid chat request."
                });
            }
            if (upstreamStatus === 504 || upstreamStatus === 408) {
                return res.status(504).json({
                    success: false,
                    message: "The AI service is taking longer than expected. Please try again."
                });
            }
            return res.status(503).json({
                success: false,
                message: "The AI assistant is temporarily unavailable. Please try again later."
            });
        }

        return res.status(200).json({
            success: true,
            reply: aiResult.reply
        });
    } catch (error) {
        if (error.name === "AbortError") {
            console.error("AI Service Request Timed Out.");
            return res.status(504).json({
                success: false,
                message: "The AI service is taking longer than expected. Please try again."
            });
        }

        console.error("AI Service Request Failed:", error.message);
        return res.status(503).json({
            success: false,
            message: "The AI assistant is temporarily unavailable."
        });
    } finally {
        clearTimeout(timeoutId);
    }
};

module.exports = {
    chatWithAi,
    fetchSanitizedPortfolioContext,
    getAiContext
};
