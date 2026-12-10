const mongoose = require("mongoose");

const experienceSchema = new mongoose.Schema(
    {
        companyName: {
            type: String,
            required: true,
            trim: true,
            maxlength: 160
        },
        role: {
            type: String,
            required: true,
            trim: true,
            maxlength: 160
        },
        employmentType: {
            type: String,
            required: true,
            enum: [
                "Full-time",
                "Part-time",
                "Internship",
                "Freelance",
                "Contract",
                "Project",
                "Other"
            ]
        },
        location: {
            type: String,
            trim: true,
            default: "",
            maxlength: 160
        },
        startDate: {
            type: Date,
            required: true
        },
        endDate: {
            type: Date,
            default: null
        },
        currentlyWorking: {
            type: Boolean,
            default: false
        },
        description: {
            type: String,
            required: true,
            trim: true,
            maxlength: 3000
        },
        technologies: {
            type: [
                {
                    type: String,
                    trim: true,
                    maxlength: 40
                }
            ],
            default: [],
            validate: {
                validator: function (technologies) {
                    return technologies.length <= 20;
                },
                message: "An experience entry cannot have more than 20 technologies."
            }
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

experienceSchema.index({ published: 1, displayOrder: 1, startDate: -1 });

module.exports = mongoose.model("Experience", experienceSchema);
