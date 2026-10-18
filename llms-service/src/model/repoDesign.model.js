const mongoose = require('mongoose');

const fileModel = new mongoose.Schema({
  files: {
    type: mongoose.Schema.Types.Mixed,
  },
  name: {
    type: String,
    required: true,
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
});

const RepoDesignModel = new mongoose.Schema(
  {
    ownerId: {
      // Postgres user id (UUID). Stored as a string; repos no longer reference a Mongo User.
      // This must match the file-service model, which reads/writes the same collection.
      type: String,
      required: true,
    },
    projectId: {
      // Postgres projects.id (UUID). This is the shared key that links the repo to its project row.
      type: String,
      default: '',
    },
    titleCode: {
      type: String,
      required: true,
    },
    main_url: {
      type: String,
      default: '',
    },
    main_description: {
      type: String,
      default: '',
    },
    files: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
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
      default: [],
    },
  },
  { timestamps: true, collection: 'repodesigns' }
);

RepoDesignModel.index({ ownerId: 1, main_url: 1 }, { unique: true });
// The code push/update/read paths also look up by ownerId+main_url; projectId is the shared key
// between stores, so an index on it lets the code viewer open by projectId without a scan.
RepoDesignModel.index({ projectId: 1 });

module.exports = mongoose.model('RepoDesign', RepoDesignModel);
