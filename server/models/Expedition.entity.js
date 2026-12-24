import { DataTypes, Model } from "sequelize";
import sequelize from "../config/sequelize.mjs";

const Expedition = sequelize.define(
  "Expeditions",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    Destination: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    CrewSize: {
      type: DataTypes.STRING,
      allowNull: false,
    },
  },
  {
    sequelize,
  }
);

console.log(
  "Expedition model created successfully:",
  Expedition === sequelize.models.Expedition
);

export default Expedition;
