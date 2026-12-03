const codes=new Set(["E_INVALID_REQUEST","E_UNKNOWN_FIELD","E_MISSING_FIELD","E_UNSUPPORTED_VERSION","E_UNSUPPORTED_TIME_PRECISION","E_UNSUPPORTED_TIMEZONE","E_INVALID_FIELD","E_INVALID_DATETIME","E_INVALID_PRECISION","E_INVALID_DATE","E_OUT_OF_RANGE","E_ENGINE_CALCULATION","E_INCOMPLETE_CHART","E_UNAUTHORIZED","E_FORBIDDEN","E_RATE_LIMIT","E_BODY_TOO_LARGE","E_TIMEOUT","E_NOT_FOUND","E_NOT_SUPPORTED","E_INVALID_JSON","E_VERSION_MISMATCH","E_BUSY","E_SCHEMA","E_INTERNAL"]);
export function errorEnvelope(error) {
 const code=codes.has(error?.code)?error.code:'E_INTERNAL';
 return {api_version:'wenzhen.error.v1',status:'error',error:{code,message:'请求未完成；请依据错误码检查输入、权限及版本。',retryable:['E_RATE_LIMIT','E_TIMEOUT','E_BUSY'].includes(code)}};
}
export function raise(code) {const e=new Error(code); e.code=code;throw e;}
