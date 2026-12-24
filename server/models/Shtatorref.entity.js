import { DataTypes, Model } from "sequelize";
import sequelize from "../config/sequelize.mjs";

const Shtatorref = sequelize.define(
  "Shtatorrefs",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    ShtatorrefName: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    ShtatorrefStartDate: {
      type: DataTypes.DATE,
      allowNull: false,
      // paranoid: true
    },
  },
  {
    sequelize,
  }
);

console.log(
  "Shtatorref model created successfully:",
  Shtatorref === sequelize.models.Shtatorref
);

export default Shtatorref;