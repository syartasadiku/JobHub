import { DataTypes, Model } from "sequelize";
import sequelize from "../config/sequelize.mjs";

const Shtator = sequelize.define(
  "Shtators",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    shtatorFullName: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    shtatorIsActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
    },
  },
  {
    sequelize,
    //paranoid: true
  }
);

console.log(
  "Shtator model created successfully:",
  Shtator === sequelize.models.Shtator
);

export default Shtator;