const mongoose = require("mongoose");

const categorySchema = new mongoose.Schema(
    {
        libelle: {type: String, required: true, trim: true, maxlength: 100},
        description: {type: String, trim: true, maxlength: 500, required: true},
    },
    {collection: "categories"}
);

categorySchema.index({ libelle: 1 }, { unique: true, collation: { locale: "fr", strength: 2 }, name: "unique_libelle_fr" });

categorySchema.index({ libelle: 1 });
categorySchema.index({ libelle: 1, _id: 1 });

module.exports =
  mongoose.models.Category || mongoose.model("Category", categorySchema);