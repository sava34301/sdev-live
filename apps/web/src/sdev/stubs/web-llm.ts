// Stub: the optional in-browser AI model (WebLLM) is not shipped to phones.
// SDEV Live runs the understander's deterministic rules only.
const unavailable = () => Promise.reject(new Error('offline: local AI model not available in SDEV Live'));
export const CreateMLCEngine = unavailable;
export const CreateWebWorkerMLCEngine = unavailable;
export class WebWorkerMLCEngineHandler {
  onmessage(): void {}
}
export const prebuiltAppConfig = { model_list: [] };
export default { CreateMLCEngine, CreateWebWorkerMLCEngine, WebWorkerMLCEngineHandler, prebuiltAppConfig };
