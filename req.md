本项目是一个使用 midscenejs + playwright的 自动化脚本生成器
用于通过CDP协议链接外部浏览器，并完成项目的自动化测试。
要求根据 原始的 https://raw.githubusercontent.com/web-infra-dev/midscene-skills/refs/heads/main/skills/browser/SKILL.md
生成适配本项目的 中文SKILL, 并进行测试
参考 demo/remote-playwright-demo.ts 中 midscene 和playwright为底座的实现方式，确保生成的SKILL能够通过cdp协议链接外部浏览器，并完成项目的自动化测试。
不要考虑midscene中puppeteer chrome-bridge， 直接使用playwright的 remote调用方式

要求：
1 所有的可配置信息都从.env加载，不要硬编码
2 分目录保存不同项目的测试代码，可以通过SKILL 和 需求描述，自动生成项目的自动化测试脚本
3 提供便捷的方式运行自动化测试脚本，例如通过命令