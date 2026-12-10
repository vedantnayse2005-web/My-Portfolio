const mongoose = require("mongoose");

const educationSchema = new mongoose.Schema(
    {
        institutionName: {
            type: String,
            required: true,
            trim: true,
            maxlength: 180
        },
        degree: {
            type: String,
            required: true,
            trim: true,
            maxlength: 160
        },
        fieldOfStudy: {
            type: String,
            required: true,
            trim: true,
            maxlength: 160
        },
        startYear: {
            type: Number,
            required: true,
            min: 1950,
            max: 2100
        },
        endYear: {
            type: Number,
            default: null,
            min: 1950,
            max: 2100
        },
        currentlyStudying: {
            type: Boolean,
            default: false
        },
        grade: {
            type: String,
            trim: true,
            default: "",
            maxlength: 60
        },
        description: {
            type: String,
            trim: true,
            default: "",
            maxlength: 3000
        },
        displayOrder: {
            type: Number,
            min: 1,
            max: 10000,
            default: 1
        },
        published: {
            type: Boolean,
            default: false
        }
    },
    {
        timestamps: true
    }
);

educationSchema.index({ published: 1, displayOrder: 1, startYear: -1 });

module.exports = mongoose.model("Education", educationSchema);
