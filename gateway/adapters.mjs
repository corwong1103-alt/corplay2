// 版本语义分离：产品/引擎/适配器各自有明确版本，避免用户把适配器版本误认为安装失败。
import { ENGINE } from '../src/index.js';
export const PRODUCT_VERSION = ENGINE.version;      // 与安装包、engine.version 一致
export const ENGINE_VERSION = ENGINE.version;
export const MCP_ADAPTER_VERSION = '1.0.1';        // 协议适配层版本，独立演进
export const CLI_ADAPTER_VERSION = '1.0.0';
