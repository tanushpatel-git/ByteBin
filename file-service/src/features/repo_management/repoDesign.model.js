const mongoose = require("mongoose")

const fileModel = new mongoose.Schema({
    files: {
        type: mongoose.Schema.Types.Mixed,
    },
    name:{
        type: String,
        required: true
    },
    sub_url: {
        type: String,
        required: true,
    },
    description: {
        type: String,
    },
    cwd: {
        type: String,
      },
    commitMessage: {
        type: String,
    },
    prDescription: {
        type: String,
    },
})
const FileModel = mongoose.model('File', fileModel)

const RepoDesignModel = new mongoose.Schema({
    ownerId: {
        // Postgres user id (UUID). Stored as a string; repos no longer reference a Mongo User.
        type: String,
        required: true,
    },
    projectId: {
        // Postgres projects.id (UUID). This is the shared key that links the repo to its project row.
        type: String,
        default: '',
    },
    name: {
        type: String,
        required: true
    },
    titleCode: {
        type: String,
        required: true
    },
    main_url: {
        type: String,
        default: ''
    },
    main_description: {
        type: String,
        default: ''
    },
    files: {
        type: mongoose.Schema.Types.Mixed,
        default: null
    },
    cwd: {
        type: String,
    },
    commitMessage: {
        type: String,
    },
    prDescription: {
        type: String,
    },
    collections_files: {
        type: [fileModel],
        default: []
    },
}, { timestamps: true })

RepoDesignModel.index({ ownerId: 1, main_url: 1 }, { unique: true })
// The code viewer reads a repo by its Postgres project id; without this index every open is a
// collection scan.
RepoDesignModel.index({ projectId: 1 })

const RepoDesign = mongoose.model('RepoDesign', RepoDesignModel)
module.exports = RepoDesign
