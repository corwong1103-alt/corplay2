# 本地化改造前的回滚

在新的空目录恢复旧源码。备份标签和对应的完整提交、tree SHA 见 [基线清单](PRE-REFACTOR-BASELINE.json)。保留当前安装和 Agent 注册路径，在隔离目录运行下列命令。

```sh
git init corplay-rollback
cd corplay-rollback
sha=218996158ecd137409c9b01539b41ae14c7c9950
git fetch git@github.com:corwong1103-alt/bazi-offline.git "refs/tags/backup/pre-corplay-local-v9-20261130-0124/$sha"
git switch --detach FETCH_HEAD
test "$(git rev-parse HEAD)" = "$sha"
node --input-type=module -e 'import {SYNTHETIC_CASES} from "./gateway/synthetic-cases.mjs"; console.log(JSON.stringify(SYNTHETIC_CASES["synthetic-2020-male-001"]));' |
  node bin/corplay.mjs paipan | jq -e '.status == "ok"'
```

V8 使用同一方法，SHA 为 `5c51f65717259b68957454ebe913c72879058348`。macOS arm64、Node v26.0.0 下，两组公开合成命例 `synthetic-2020-male-001` 和 `synthetic-2020-male-002` 的 `facts` 在现用 2.0.0 和两个源码恢复目录逐字段一致。该验证覆盖源码恢复和 CLI 排盘。历史安装包恢复、卸载后回滚和客户端切换仍待运行。

本机安装归档、Git bundles 和工作区快照保存在权限受限的 `~/.local/state/corplay-local-v9/20261130-012427/local/`。先用该目录下的 `SHA256SUMS` 检查文件，再解压至独立位置。配置备份含本机信息，仅供本机恢复。

追加验证已按冻结 SHA256 下载历史 V8 安装包和解包器，在独立前缀安装 100 个文件。两组公开合成例的安装版事实与恢复源码一致。卸载入口已检查 dry-run；实际新旧卸载隔离由 Node v22.23.5 下的 `node tools/corplay-coexist.test.mjs` 覆盖。该测试先逐字节复建历史 Wenzhen 包，再验证新版卸载后旧版仍可运行。
