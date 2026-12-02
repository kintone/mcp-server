import type { Tool } from "./types/tool.js";
import { addRecordComment } from "./kintone/record/add-record-comment.js";
import { addRecords } from "./kintone/record/add-records.js";
import { deleteRecords } from "./kintone/record/delete-records.js";
import { getRecordComments } from "./kintone/record/get-record-comments.js";
import { getRecords } from "./kintone/record/get-records.js";
import { updateRecords } from "./kintone/record/update-records.js";
import { getApp } from "./kintone/app/get-app.js";
import { getApps } from "./kintone/app/get-apps.js";
import { getFormFields } from "./kintone/app/get-form-fields.js";
import { getFormLayout } from "./kintone/app/get-form-layout.js";
import { updateFormFields } from "./kintone/app/update-form-fields.js";
import { updateFormLayout } from "./kintone/app/update-form-layout.js";
import { patchFormLayout } from "./kintone/app/patch-form-layout/index.js";
import { deleteFormFields } from "./kintone/app/delete-form-fields.js";
import { getProcessManagement } from "./kintone/app/get-process-management.js";
import { getAppDeployStatus } from "./kintone/app/get-app-deploy-status.js";
import { getGeneralSettings } from "./kintone/app/get-general-settings.js";
import { getCustomization } from "./kintone/app/get-customization.js";
import { addFormFields } from "./kintone/app/add-form-fields.js";
import { updateStatuses } from "./kintone/record/update-statuses.js";
import { addApp } from "./kintone/app/add-app.js";
import { deployApp } from "./kintone/app/deploy-app.js";
import { updateGeneralSettings } from "./kintone/app/update-general-settings.js";
import { downloadFile } from "./kintone/file/download-file.js";
import { addSpaceFromTemplate } from "./kintone/space/add-space-from-template.js";
import { getSpace } from "./kintone/space/get-space.js";
import { search } from "./kintone/search/search.js";
import { updateSpace } from "./kintone/space/update-space.js";
import { deleteSpace } from "./kintone/space/delete-space.js";

export { createToolCallback } from "./factory.js";
export const tools: Array<Tool<any, any>> = [
  getApp,
  getApps,
  getFormFields,
  getFormLayout,
  updateFormFields,
  updateFormLayout,
  patchFormLayout,
  deleteFormFields,
  getProcessManagement,
  getAppDeployStatus,
  getGeneralSettings,
  getCustomization,
  addFormFields,
  updateStatuses,
  addRecords,
  deleteRecords,
  getRecords,
  getRecordComments,
  addRecordComment,
  updateRecords,
  addApp,
  deployApp,
  updateGeneralSettings,
  downloadFile,
  addSpaceFromTemplate,
  getSpace,
  search,
  updateSpace,
  deleteSpace,
] as const;
