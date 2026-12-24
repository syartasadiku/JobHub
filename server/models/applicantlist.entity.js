import { DataTypes, Model } from "sequelize";
import sequelize from "../config/sequelize.mjs";

const ApplicantList = sequelize.define(
  "ApplicantList",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    isSelected: {
      type: DataTypes.BOOLEAN,
      defaultValue: null,
      allowNull: true,
    },
    resumeAIScore: {
      type: DataTypes.DECIMAL(5, 2),
      defaultValue: null,
      allowNull: true,
    }
  },
  {
    sequelize, // We need to pass the connection instance
  }
);

console.log("ApplicantList model created successfully:", ApplicantList === sequelize.models.ApplicantList);

export default ApplicantList;
