const { isValidUserId } = require("../../../lib/validateId")

const validateGetRepoByCommits = (req, res, next) => {
    const { userId } = req.params
    const { search } = req.body

    if (!userId) {
        return res.status(400).json({
            success: false,
            message: "User id is required"
        })
    }

    if (!isValidUserId(userId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid user id"
        })
    }

    if (search !== undefined && typeof search !== "string") {
        return res.status(400).json({
            success: false,
            message: "Search must be a string"
        })
    }

    next()
}

const validateGetRepoByProjectId = (req, res, next) => {
    const { projectId } = req.params

    if (!projectId) {
        return res.status(400).json({
            success: false,
            message: "Project id is required"
        })
    }

    if (!isValidUserId(projectId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid project id"
        })
    }

    next()
}

const validateGetAllRepos = (req, res, next) => {
    const { userId } = req.params

    if (!userId) {
        return res.status(400).json({
            success: false,
            message: "User id is required"
        })
    }

    if (!isValidUserId(userId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid user id"
        })
    }

    next()
}

module.exports = { validateGetRepoByProjectId, validateGetRepoByCommits, validateGetAllRepos }