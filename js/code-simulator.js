class CodeSimulator {
  constructor() {
    this.problems = [];
    this.simulationConfig = {
      defaultExecTime: 0.05,
      defaultMemory: 4096
    };
  }

  // 语法静态检查
  analyzeCode(code) {
    const result = {
      errors: [],
      warnings: [],
      isSyntaxValid: true
    };

    if (!code.includes("#include <iostream>") && !code.includes("#include \"iostream\"")) {
      result.errors.push("缺少必要头文件：iostream（C++输出功能依赖）");
      result.isSyntaxValid = false;
    }

    if (!code.match(/int\s+main\s*\(/)) {
      result.errors.push("缺少main函数：程序必须有且仅有一个main函数作为入口");
      result.isSyntaxValid = false;
    }

    if (code.includes("system(")) {
      result.errors.push("检测到危险代码：system()调用可能导致安全风险，禁止使用");
      result.isSyntaxValid = false;
    }

    if (!code.includes("cout") && !code.includes("printf")) {
      result.errors.push("缺少输出语句：cout/printf，无法生成执行结果");
      result.isSyntaxValid = false;
    }

    if (!code.includes("return 0;") && result.isSyntaxValid) {
      result.warnings.push("建议在main函数末尾添加return 0;（C++程序规范）");
    }

    if (code.includes("cout") && !code.includes("using namespace std;") && result.isSyntaxValid) {
      result.warnings.push("使用cout但未声明using namespace std;，可能导致编译错误");
    }

    return result;
  }

  /**
   * 动态通用判题（对接教师下发自定义题目）
   * @param {string} code 用户代码
   * @param {string} expectedOutput 教师设置的预期输出
   * @returns 判题结果对象
   */
  simulateDynamicExecution(code, expectedOutput) {
    const analysisResult = this.analyzeCode(code);
    if (!analysisResult.isSyntaxValid) {
      return this.generateFailedReport(analysisResult);
    }

    let actualOutput = "";
    // 匹配字符串输出 cout << "xxx"
    const strMatch = code.match(/cout\s*<<\s*["'](.*?)["']/);
    // 匹配数字输出 cout << 数字
    const numMatch = code.match(/cout\s*<<\s*(\d+)/);

    if (strMatch && strMatch[1]) {
      actualOutput = strMatch[1].trim();
    } else if (numMatch && numMatch[1]) {
      actualOutput = numMatch[1].trim();
    }

    const targetExpect = expectedOutput.trim();
    const isCorrect = actualOutput === targetExpect;
    const score = isCorrect ? 100 : 0;
    let feedback = isCorrect ? "输出完全匹配预期，代码正确！" : `模拟输出：${actualOutput || "无"}，预期输出：${targetExpect}，请修改打印内容`;

    return {
      success: true,
      output: actualOutput,
      expectedOutput: targetExpect,
      score: score,
      execTime: this.simulationConfig.defaultExecTime,
      memoryUsed: this.simulationConfig.defaultMemory,
      errors: analysisResult.errors,
      warnings: analysisResult.warnings,
      feedback: feedback
    };
  }

  // 语法错误统一返回模板
  generateFailedReport(analysisResult) {
    return {
      success: false,
      output: "",
      expectedOutput: "",
      score: 0,
      execTime: 0,
      memoryUsed: 0,
      errors: analysisResult.errors,
      warnings: analysisResult.warnings,
      feedback: "语法检查未通过，无法执行代码，请先修复错误"
    };
  }

  // 废弃旧固定题号接口，兼容旧调用报错提示
  getProblemById(problemId) {
    return null;
  }
  getAllProblems() {
    return [];
  }
  simulateExecution(code, problemId) {
    throw new Error("simulateExecution已废弃，请使用simulateDynamicExecution(code, 预期输出)");
  }

  // 生成完整文字报告（弹窗展示用）
  generateDetailedReport(code, expectedOutput) {
    const result = this.simulateDynamicExecution(code, expectedOutput);
    let report = `
==================== 代码模拟执行报告 ====================
----------------------------------------------------
执行状态：${result.success ? "✅ 成功" : "❌ 失败"}
模拟输出：${result.output || "无"}
预期输出：${result.expectedOutput || "无"}
得分：${result.score}/100
模拟执行时间：${result.execTime.toFixed(4)} 秒
模拟内存使用：${result.memoryUsed} KB
----------------------------------------------------
反馈信息：${result.feedback}
----------------------------------------------------`;

    if (result.errors.length > 0) {
      report += `
错误列表：
${result.errors.map((err, idx) => `  ${idx + 1}. ${err}`).join('\n')}`;
    }

    if (result.warnings.length > 0) {
      report += `
警告列表：
${result.warnings.map((warn, idx) => `  ${idx + 1}. ${warn}`).join('\n')}`;
    }

    report += `
====================================================`;
    return report;
  }
}

// 全局挂载，供页面调用
if (typeof window !== 'undefined') {
  window.CodeSimulator = CodeSimulator;
  window.codeSimulator = new CodeSimulator();
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CodeSimulator;
}