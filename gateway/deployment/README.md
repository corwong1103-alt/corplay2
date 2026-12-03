# 私有云部署与恢复
当前 BLOCKED_DEPLOY_AUTH；下列操作仅供已授权云环境操作员使用，不在用户 Mac 执行，不自动购买/部署。

构建上下文为本仓库冻结提交，Docker 基础镜像按 digest 锁定；运行时无 npm/pip 依赖。Node CI与容器均固定22.23.5；容器迁至官方trixie-slim固定digest并固定zlib安全补丁版本，移除npm/yarn。发布前核对补丁和镜像扫描，不能把开发测试作为安全更新替代。

1. 在获准云主机从 GitHub 拉取审查通过的完整 Commit。验证 Git SHA 与 PR head，保存前一镜像 digest 与配置版本；不要复制私人命例。
2. 密钥由云secret manager挂载为只读文件（JSON数组 token/scopes），每个兼容客户端独立随机≥32字节token、最小scope。不可将token写入仓库/Issue/Actions inputs或构建层。文件仅服务账号可读。
3. 将已审计完整代码fingerprint设置为 WZH_EXPECTED_FINGERPRINT。网关发现不匹配直接拒绝启动；版本切换不能静默。
4. 私网 compose 文件只映射127.0.0.1。TLS反代由获准云环境提供，禁止记录Authorization、请求/响应正文或URL参数。也可用WZH_TLS_CERT/WZH_TLS_KEY只读文件启用网关原生TLS（最低1.2）；正式证书与域名需授权。
5. 明确允许的Origin设置WZH_ORIGINS，逗号分隔。默认拒绝所有带Origin的浏览器请求，接受无Origin且已鉴权的服务客户端。不要设置通配符。
6. 先跑合成paipan/evidence/report与官方SDK，再验证两位真实Agent、鉴权、限流、超时、旧token撤销和网络失败。私人生辰测试需独立同意，不进入Github。
7. 运行node gateway/release-gate.mjs；非零或任何BLOCKED禁止发布。用户已明确保留旧CLI人话成品与新工具溯源报告两套门禁，完整发布必须均达标。ChatGPT整体审查与用户上线授权均未完成。

## 数据、监控与故障恢复
服务无数据库、请求缓存、磁盘命例或分析日志；请求在worker内计算后销毁。默认上限16KiB/请求、5秒、4 worker、单token60请求/分钟。重复只读调用返回同值，不创建任务，不跨principal缓存。限流在单实例内，不支持集群共享配额；扩容需网关层统一限流。

仅聚合记录HTTP状态/延时/worker压力/版本，不采集IP、出生时间、token或返回命盘。/metrics提供鉴权后的进程内聚合请求数、状态码计数、总延时及活跃worker数，不含请求/token/IP，重启清零；云侧可脱敏抓取，不内置持久存储。401检查授权，403检查scope/Origin，409检查版本，413检查大小，429退避，408/503暂停重试并检查负载。拒绝错误时不回显私人输入。

备份仅包含源Commit、镜像digest、配置版本、secret manager引用；不备份计算请求。恢复时先装相同版本再私网合成验证。回滚先停新请求，切换前一审核镜像/配置、相应EXPECTED_FINGERPRINT，重建实例以清空内存，验证合成fact digest一致。不得将新配置指纹强行配给旧代码；新旧schema不兼容时按版本URL隔离。

## 已知生产限制
未部署公网域名/证书。静态Bearer适配能设header的Agent/API；ChatGPT只能OAuth，网关已实现同源OAuth2.1（授权码+PKCE S256+DCR+刷新，见docs/wz-master/CHATGPT-CONNECTOR.md与gateway/oauth.test.mjs），但尚未在公网端点做真实ChatGPT调用。没有远程端点就没有真实多Agent验收。跨实例配额、云监控、密钥轮换演练、灾备和生产镜像漏洞可达性/剩余High匹配复核须在已批准环境完成；现有Actions扫描见CONTAINER-SECURITY.md，不宣称零漏洞。
