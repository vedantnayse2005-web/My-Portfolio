const express = require("express");
const protectAdmin = require("../middleware/authMiddleware");
const {
    deleteExperience,
    getAdminExperience,
    getPublicExperience,
    saveExperience,
    setExperiencePublished
} = require("../controllers/experienceController");

const router = express.Router();

router.get("/admin", protectAdmin, getAdminExperience);
router.get("/", getPublicExperience);
router.post("/", protectAdmin, (req, res) => saveExperience(req, res, true));
router.put("/:id", protectAdmin, (req, res) => saveExperience(req, res, false));
router.patch("/:id/publish", protectAdmin, setExperiencePublished);
router.delete("/:id", protectAdmin, deleteExperience);

module.exports = router;
