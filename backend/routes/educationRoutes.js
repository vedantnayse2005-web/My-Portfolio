const express = require("express");
const protectAdmin = require("../middleware/authMiddleware");
const {
    deleteEducation,
    getAdminEducation,
    getPublicEducation,
    saveEducation,
    setEducationPublished
} = require("../controllers/experienceController");

const router = express.Router();

router.get("/admin", protectAdmin, getAdminEducation);
router.get("/", getPublicEducation);
router.post("/", protectAdmin, (req, res) => saveEducation(req, res, true));
router.put("/:id", protectAdmin, (req, res) => saveEducation(req, res, false));
router.patch("/:id/publish", protectAdmin, setEducationPublished);
router.delete("/:id", protectAdmin, deleteEducation);

module.exports = router;
