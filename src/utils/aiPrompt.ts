export const AI_PROMPT = `请将以下题目内容转换为 JSON 格式，严格遵循以下结构：

{
  "name": "题库名称",
  "questions": [
    {
      "type": "single",
      "question": "题目内容",
      "options": {"A": "选项A", "B": "选项B", "C": "选项C", "D": "选项D"},
      "answer": ["B"],
      "explanation": "整题解析，说明正确答案和核心原因",
      "optionExplanations": {
        "A": "选项A为什么对或错",
        "B": "选项B为什么对或错",
        "C": "选项C为什么对或错",
        "D": "选项D为什么对或错"
      }
    }
  ]
}

规则：
1. type 取值：single（单选）/ multiple（多选）/ judge（判断）/ blank（填空）/ short（简答）
2. 单选题 answer 为一个字母的数组，如 ["B"]
3. 多选题 answer 为多个字母的数组，如 ["A", "C"]
4. 判断题没有 options，answer 为 ["true"] 或 ["false"]
5. 填空题没有 options，answer 为答案文本数组
6. 简答题没有 options，answer 为参考答案数组
7. options 的 key 必须是大写字母 A/B/C/D/E...
8. 保持原题内容不变，不要修改题意
9. explanation 必须尽量生成；如果原文已有解析则保留并整理为简洁 Markdown
10. 选择题必须生成 optionExplanations，key 与 options 完全一致，每个选项说明为什么对或错
11. 判断题可用 optionExplanations 的 "true" 和 "false" 分别解释正确/错误判断
12. 填空题和简答题没有选项时可省略 optionExplanations
13. 只输出 JSON，不要其他内容

以下是题目内容：
`;
