// backend/shared/models/AppSetting.cjs
const mongoose = require('mongoose');

const appSettingSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  value: { type: mongoose.Schema.Types.Mixed, required: true },
  updatedAt: { type: Date, default: Date.now }
});

const AppSetting = mongoose.model('AppSetting', appSettingSchema);
module.exports = AppSetting;
