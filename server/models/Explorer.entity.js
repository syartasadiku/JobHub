import { DataTypes, Model } from "sequelize";
import sequelize from "../config/sequelize.mjs";

const Explorer = sequelize.define(
  "Explorers",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    Name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    Nationality: {
      type: DataTypes.STRING,
      allowNull: false,
    },
  },
  {
    sequelize,
  }
);

console.log(
  "Explorer model created successfully:",
  Explorer === sequelize.models.Explorer
);

export default Explorer;
