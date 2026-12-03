# 容器扫描与修复证据

旧镜像：官方node22-bookworm-slim，固定digest5ec23b7c622b00547753bc6ffd78085dd868a68aeb41c8e0a1418f033e13d96d，实际Node22.23.4。WZ Master43137497951的container作业130916240222完成非root/只读/四工具/MCP/52参考，并由Grype0.121.3扫描出Critical2、High59、Medium90、Low17、Negligible64。扫描不是零漏洞声明。

产物13908575391已通过连接器取回并在RAM中解ZIP（无本机文件）；ZIP SHA256=3597a500183eed2dbc65ae70205f4ba4afba6b0e8a67eb18063164323c8a133d。实际image ID sha256:46c8af36460f0a20c75cf1dfaae67e913052dd24c8556ba687634c008429b471；非root node、read_only=true、privileged=false、cap_drop=ALL、no-new-privileges、256MiB/1CPU/64PID。

Critical两条为同一[CVE-2026-5450](https://security-tracker.debian.org/tracker/CVE-2026-5450)在libc-bin/libc6的匹配。Debian官方记录bookworm2.36-9+deb12u14仍受影响、trixie2.41-12+deb13u4已修复，并把bookworm处置列no-dsa/minor issue；保留扫描器与发行商严重级别差异，不自行隐去。High可修复项包括npm自带brace-expansion、ip-address、picomatch、pacote、sigstore；例如[官方审阅GHSA-rgw5-rvv9-x895](https://github.com/advisories/GHSA-rgw5-rvv9-x895)。本服务不使用npm/yarn运行依赖。

2026-11-12重新核对Docker Hub官方library/node：22.23.5-trixie-slim对应manifest digest68c76cfad89921b927eae28ba21407475e29d0ce450afcdbe70c1532db042b64，已固定写Dockerfile。升级基础发行版并移除不使用的包管理器；新镜像须重新通过全部52个独立参考与四工具、实际Node22.23.5检查及扫描后才记录结果。本文写入时新扫描NOT_RUN，不沿用旧PASS，不消除历史证据，不推送公网registry。

## 第二轮真实结果与zlib补丁

迁移后的Node22.23.5/trixie镜像在run43138874315/container130920723332完成52/52、四工具与只读非root检查；扫描Critical=0、High=60、Medium=59、Low=14、Unknown=10、Negligible=49。产物13909335236在RAM解ZIP，SHA256=2ce1fd2df3764b208b717c824cbb9888d7f3f79adeffc2e6ffbe4f5452bb43c7；实际image ID sha256:735f6b75b95dc21c98f7fd0cb5320571bc4d65a43a59c8d4f4817b6deed1b0b0。不是“已无高危”，没有隐藏未修复项。

全部High已分组回读：剩余均为Debian安装组件，未发现已移除npm路径的High。可修复项包括zlib1g的CVE-2026-76844/CVE-2026-85091；[Debian官方记录1](https://security-tracker.debian.org/tracker/CVE-2026-76844)与[记录2](https://security-tracker.debian.org/tracker/CVE-2026-85091)均给出trixie安全修复版本1:1.3.dfsg+really1.3.1-1+deb13u1。本次Dockerfile通过签名Debian源只升级该确切版本，容器检查版本必须完全相等；后续重新扫描，尚不能预称通过。其他High多数状态wont-fix，涉及glibc、GCC运行库、util-linux、SQLite、ncurses、Perl等，需按发行商解释与实际可达性评审，不能简单忽略或假称全部可利用。

基础digest锁定之外的zlib安全包版本明确固定，APT索引签名/包校验仍必须成功。重建证明为版本/行为可复现，不宣称Docker镜像逐字节重建一致。未经用户批准不公开部署或推送镜像。
