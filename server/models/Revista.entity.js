import { DataTypes, Model } from "sequelize";
import sequelize from "../config/sequelize.mjs";

const Revista = sequelize.define(
  "Revistas",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    MagazineName: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    IssueNumber: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
  },
  {
    sequelize,
  }
);

console.log(
  "Revista model created successfully:",
  Revista === sequelize.models.Revista
);

export default Revista;
