const mongoose = require("mongoose");
const Experience = require("../models/Experience");
const Education = require("../models/Education");

const EMPLOYMENT_TYPES = [
    "Full-time",
    "Part-time",
    "Internship",
    "Freelance",
    "Contract",
    "Project",
    "Other"
];

const parseBoolean = (value) => {
    if (typeof value === "boolean") return value;
    if (value === "true") return true;
    if (value === "false") return false;
    return null;
};

const parseIntegerInRange = (value, min, max) => {
    if (value === "" || value === null || value === undefined) return null;
    const num = typeof value === "number" ? value : Number(value);
    if (!Number.isInteger(num) || num < min || num > max) return null;
    return num;
};

const validateId = (id, res, label) => {
    if (!mongoose.isValidObjectId(id)) {
        res.status(400).json({ success: false, message: `Invalid ${label} ID.` });
        return false;
    }
    return true;
};

const normalizeExperience = (data, existing = {}) => {
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;

    const stringFields = ["companyName", "role", "employmentType", "location", "description"];
    if (stringFields.some((field) => data[field] !== undefined && typeof data[field] !== "string")) {
        return null;
    }

    const companyName = (data.companyName ?? existing.companyName ?? "").trim();
    const role = (data.role ?? existing.role ?? "").trim();
    const employmentType = (data.employmentType ?? existing.employmentType ?? "").trim();
    const location = (data.location ?? existing.location ?? "").trim();
    const description = (data.description ?? existing.description ?? "").trim();

    const technologiesInput = data.technologies ?? existing.technologies ?? [];
    const rawTechnologies = Array.isArray(technologiesInput)
        ? technologiesInput
        : typeof technologiesInput === "string"
            ? technologiesInput.split(",")
            : null;

    if (
        !rawTechnologies ||
        rawTechnologies.length > 20 ||
        rawTechnologies.some((item) => typeof item !== "string" || item.trim().length > 40)
    ) {
        return null;
    }

    const technologies = rawTechnologies.map((item) => item.trim()).filter(Boolean);

    const startValue = data.startDate ?? existing.startDate;
    const startDate = startValue ? new Date(startValue) : null;
    const currentlyWorking = parseBoolean(data.currentlyWorking ?? existing.currentlyWorking ?? false);
    const endValue = currentlyWorking ? null : (data.endDate ?? existing.endDate ?? null);
    const endDate = endValue ? new Date(endValue) : null;

    const displayOrder = parseIntegerInRange(data.displayOrder ?? existing.displayOrder ?? 1, 1, 10000);
    const published = parseBoolean(data.published ?? existing.published ?? false);

    if (
        !companyName || companyName.length > 160 ||
        !role || role.length > 160 ||
        !EMPLOYMENT_TYPES.includes(employmentType) ||
        location.length > 160 ||
        !description || description.length > 3000 ||
        !startDate || Number.isNaN(startDate.getTime()) ||
        currentlyWorking === null ||
        (!currentlyWorking && !endDate) ||
        (endDate && (Number.isNaN(endDate.getTime()) || endDate < startDate)) ||
        displayOrder === null ||
        published === null
    ) {
        return null;
    }

    return {
        companyName,
        role,
        employmentType,
        location,
        startDate,
        endDate,
        currentlyWorking,
        description,
        technologies,
        displayOrder,
        published
    };
};

const normalizeEducation = (data, existing = {}) => {
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;

    const stringFields = ["institutionName", "degree", "fieldOfStudy", "grade", "description"];
    if (stringFields.some((field) => data[field] !== undefined && typeof data[field] !== "string")) {
        return null;
    }

    const institutionName = (data.institutionName ?? existing.institutionName ?? "").trim();
    const degree = (data.degree ?? existing.degree ?? "").trim();
    const fieldOfStudy = (data.fieldOfStudy ?? existing.fieldOfStudy ?? "").trim();
    const grade = (data.grade ?? existing.grade ?? "").trim();
    const description = (data.description ?? existing.description ?? "").trim();

    const startYear = parseIntegerInRange(data.startYear ?? existing.startYear, 1950, 2100);
    const currentlyStudying = parseBoolean(data.currentlyStudying ?? existing.currentlyStudying ?? false);
    const endYear = currentlyStudying
        ? null
        : parseIntegerInRange(data.endYear ?? existing.endYear, 1950, 2100);

    const displayOrder = parseIntegerInRange(data.displayOrder ?? existing.displayOrder ?? 1, 1, 10000);
    const published = parseBoolean(data.published ?? existing.published ?? false);

    if (
        !institutionName || institutionName.length > 180 ||
        !degree || degree.length > 160 ||
        !fieldOfStudy || fieldOfStudy.length > 160 ||
        grade.length > 60 ||
        description.length > 3000 ||
        startYear === null ||
        currentlyStudying === null ||
        (!currentlyStudying && endYear === null) ||
        (endYear !== null && endYear < startYear) ||
        displayOrder === null ||
        published === null
    ) {
        return null;
    }

    return {
        institutionName,
        degree,
        fieldOfStudy,
        startYear,
        endYear,
        currentlyStudying,
        grade,
        description,
        displayOrder,
        published
    };
};

const getPublicExperience = async (req, res) => {
    try {
        const entries = await Experience.find({ published: true })
            .sort({ displayOrder: 1, startDate: -1, _id: 1 })
            .lean();
        return res.status(200).json({ success: true, data: entries });
    } catch (error) {
        console.error("Fetch Public Experience Error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to fetch experience records." });
    }
};

const getAdminExperience = async (req, res) => {
    try {
        const entries = await Experience.find()
            .sort({ displayOrder: 1, startDate: -1, _id: 1 })
            .lean();
        return res.status(200).json({ success: true, data: entries });
    } catch (error) {
        console.error("Fetch Admin Experience Error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to fetch experience records." });
    }
};

const saveExperience = async (req, res, create) => {
    if (!create && !validateId(req.params.id, res, "experience")) return;

    try {
        const existing = create ? {} : await Experience.findById(req.params.id);
        if (!create && !existing) {
            return res.status(404).json({ success: false, message: "Experience record not found." });
        }

        const data = normalizeExperience(req.body, existing);
        if (!data) {
            return res.status(400).json({
                success: false,
                message: "Experience fields are invalid. Check required fields, dates, technologies, and display order."
            });
        }

        const entry = create
            ? await Experience.create(data)
            : await Experience.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });

        return res.status(create ? 201 : 200).json({
            success: true,
            message: create ? "Experience record created." : "Experience record updated.",
            data: entry
        });
    } catch (error) {
        console.error("Save Experience Error:", error.message);
        if (error.name === "ValidationError") {
            return res.status(400).json({ success: false, message: "Experience data failed validation." });
        }
        return res.status(500).json({ success: false, message: "Unable to save experience record." });
    }
};

const setExperiencePublished = async (req, res) => {
    if (!validateId(req.params.id, res, "experience")) return;
    if (typeof req.body?.published !== "boolean") {
        return res.status(400).json({ success: false, message: "Published must be true or false." });
    }

    try {
        const entry = await Experience.findByIdAndUpdate(
            req.params.id,
            { published: req.body.published },
            { new: true, runValidators: true }
        );
        if (!entry) {
            return res.status(404).json({ success: false, message: "Experience record not found." });
        }
        return res.status(200).json({
            success: true,
            data: entry,
            message: entry.published ? "Experience published." : "Experience unpublished."
        });
    } catch (error) {
        console.error("Publish Experience Error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to update publication status." });
    }
};

const deleteExperience = async (req, res) => {
    if (!validateId(req.params.id, res, "experience")) return;

    try {
        const entry = await Experience.findByIdAndDelete(req.params.id);
        if (!entry) {
            return res.status(404).json({ success: false, message: "Experience record not found." });
        }
        return res.status(200).json({ success: true, message: "Experience record deleted." });
    } catch (error) {
        console.error("Delete Experience Error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to delete experience record." });
    }
};

const getPublicEducation = async (req, res) => {
    try {
        const entries = await Education.find({ published: true })
            .sort({ displayOrder: 1, startYear: -1, _id: 1 })
            .lean();
        return res.status(200).json({ success: true, data: entries });
    } catch (error) {
        console.error("Fetch Public Education Error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to fetch education records." });
    }
};

const getAdminEducation = async (req, res) => {
    try {
        const entries = await Education.find()
            .sort({ displayOrder: 1, startYear: -1, _id: 1 })
            .lean();
        return res.status(200).json({ success: true, data: entries });
    } catch (error) {
        console.error("Fetch Admin Education Error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to fetch education records." });
    }
};

const saveEducation = async (req, res, create) => {
    if (!create && !validateId(req.params.id, res, "education")) return;

    try {
        const existing = create ? {} : await Education.findById(req.params.id);
        if (!create && !existing) {
            return res.status(404).json({ success: false, message: "Education record not found." });
        }

        const data = normalizeEducation(req.body, existing);
        if (!data) {
            return res.status(400).json({
                success: false,
                message: "Education fields are invalid. Check required fields, years, and display order."
            });
        }

        const entry = create
            ? await Education.create(data)
            : await Education.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });

        return res.status(create ? 201 : 200).json({
            success: true,
            message: create ? "Education record created." : "Education record updated.",
            data: entry
        });
    } catch (error) {
        console.error("Save Education Error:", error.message);
        if (error.name === "ValidationError") {
            return res.status(400).json({ success: false, message: "Education data failed validation." });
        }
        return res.status(500).json({ success: false, message: "Unable to save education record." });
    }
};

const setEducationPublished = async (req, res) => {
    if (!validateId(req.params.id, res, "education")) return;
    if (typeof req.body?.published !== "boolean") {
        return res.status(400).json({ success: false, message: "Published must be true or false." });
    }

    try {
        const entry = await Education.findByIdAndUpdate(
            req.params.id,
            { published: req.body.published },
            { new: true, runValidators: true }
        );
        if (!entry) {
            return res.status(404).json({ success: false, message: "Education record not found." });
        }
        return res.status(200).json({
            success: true,
            data: entry,
            message: entry.published ? "Education published." : "Education unpublished."
        });
    } catch (error) {
        console.error("Publish Education Error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to update publication status." });
    }
};

const deleteEducation = async (req, res) => {
    if (!validateId(req.params.id, res, "education")) return;

    try {
        const entry = await Education.findByIdAndDelete(req.params.id);
        if (!entry) {
            return res.status(404).json({ success: false, message: "Education record not found." });
        }
        return res.status(200).json({ success: true, message: "Education record deleted." });
    } catch (error) {
        console.error("Delete Education Error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to delete education record." });
    }
};

module.exports = {
    deleteEducation,
    deleteExperience,
    getAdminEducation,
    getAdminExperience,
    getPublicEducation,
    getPublicExperience,
    saveEducation,
    saveExperience,
    setEducationPublished,
    setExperiencePublished
};
