const RepoDesign = require("../repoDesign.model")

const deleteRepo = async (req, res) => {
    try {
        const { userId, mainFileName, subFileName } = req.body

        if (subFileName) {
            // Only ever pull the one sub, and never drop the document here. The main repo still
            // exists as far as the user is concerned, even when it has no pushed code and this was
            // its last sub — the document lives until the main repo itself is deleted. Deleting a
            // sub must leave the main repo (and its code id) intact.
            const updated = await RepoDesign.findOneAndUpdate(
                {
                    ownerId: userId,
                    main_url: mainFileName,
                    'collections_files.sub_url': subFileName,
                },
                { $pull: { collections_files: { sub_url: subFileName } } },
                { new: true }
            )

            if (!updated) {
                return res.status(404).json({
                    success: false,
                    message: "Repo or sub file not found"
                })
            }

            return res.status(200).json({
                success: true,
                message: `Sub file '${subFileName}' deleted successfully`
            })
        }

        const deleted = await RepoDesign.findOneAndDelete({ ownerId: userId, main_url: mainFileName })
        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: "Repo not found"
            })
        }

        return res.status(200).json({
            success: true,
            message: `Repo '${mainFileName}' deleted successfully`
        })
    } catch (error) {
        console.log(error)
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        })
    }
}

module.exports = { deleteRepo }