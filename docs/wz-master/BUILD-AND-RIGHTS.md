# 构建、依赖和分发范围

WZ-MASTER-001候选；不等于公开生产发布。所有运行/构建/下载/扫描在GitHub临时runner，未在用户电脑创建工程，未push镜像至registry。

运行时外部npm/pip依赖为0；vendor/lunar.js随附MIT许可，构建清单记录代码与许可SHA256。自有代码未擅自新增开源许可。现代著作转录、点校本及站点资料的研究保管不等于可对外/商业分发，授权记录尚待独立复核；不复制完整3589章corpus，不公开发布现有数据/镜像。

Node CI固定22.23.5；容器固定gateway/Dockerfile官方node22镜像digest，实际容器Node版本写CI日志，必须以容器52个独立参考与四工具E2E证明其可复现性，不能只凭版本标签。runtime/security artifact记录实际image ID、非root、只读、cap_drop与资源限制，不含环境变量/令牌。

CI专用Python3.12/Linux x86_64六个wheel版本及SHA256来自官方PyPI版本JSON（2026-11-12读取）。pip以--no-deps --require-hashes --only-binary安装；真正破坏attrs哈希的负例必须被pip拒绝。官方MCP SDK使用独立package-lock，在RUNNER_TEMP安装；不进入运行时镜像依赖。

node gateway/build-manifest.mjs在Actions输出Commit、引擎指纹、Node/架构、依赖哈希、知识库/corpus锁、基础镜像、白名单合成facts digest与权利状态；输出不含请求正文/secret环境。源码完整Git SHA与运行内容指纹是两个维度，不可混用。

镜像审计使用[Anchore Grype官方v0.121.3](https://github.com/anchore/grype/releases/tag/v0.121.3)linux_amd64发布资产及release API记录SHA256，先校验后执行。仅本地扫描临时runner内Docker镜像，下载漏洞库、不上传镜像或源码、不写用户电脑。原始扫描报告与按严重级别计数保留7天；有匹配或扫描失败须如实列风险，不把“跑过扫描”写成“无漏洞”。镜像发布、公开域名、收费、真实私人计算均仍需要独立用户授权。
