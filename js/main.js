// 全局变量：按账号隔离数据
let currentUserKey = '';
let userInfo = {
  account: '',
  name: '',
  className: '',
  classCode: ''
};
// 存储当前班级教师布置的所有编程作业
let classAssignList = [];
// 动态题目进度（key为教师下发题目唯一ID，不再固定1-5）
let problemProgress = {};

// ========== 公告全局变量 ==========
let noticeList = [];        // 公告列表
let currentNoticePage = 1;  // 当前页码
const noticePerPage = 1;    // 每页1条公告

// ========== 班级功能全局变量 ==========
let membersVisible = false; // 班级成员面板显示状态

// 核心：按账号加载用户信息、进度、本班教师布置作业
window.loadUserInfoByKey = async function(userKey) {
  currentUserKey = userKey;
  // 读取当前登录用户信息（包含账号）
  const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
  userInfo.account = currentUser.account || '';
  userInfo.name = currentUser.name || '';
  userInfo.className = currentUser.className || '';
  userInfo.classCode = currentUser.classCode || '';

  // 读取该账号专属动态进度对象
  problemProgress = JSON.parse(localStorage.getItem(userKey) || '{}');

  // 登录后加载本班教师布置的编程作业
  await loadClassAssignProblems();
  // 加载公告
  loadMyClassNotices();
  // 加载班级信息
  loadMyClass();
  loadMyClassOptions();
  // 刷新题目下拉选择框
  renderProblemSelector();
};

// 加载当前班级教师布置的所有编程作业（从assignments读取）
async function loadClassAssignProblems() {
  if (!userInfo.classCode) {
    classAssignList = [];
    return;
  }
  // 优先同步云端布置数据
  if (window.cloudDbUtils) {
    const assignRes = await cloudDbUtils.query('assignments', { classCode: userInfo.classCode });
    if (assignRes.success && assignRes.data.length > 0) {
      localStorage.setItem('assignments', JSON.stringify(assignRes.data));
    }
  }
  const allAssign = JSON.parse(localStorage.getItem('assignments') || '[]');
  // 筛选当前班级的布置作业
  classAssignList = allAssign.filter(item => item.classCode === userInfo.classCode);
}

// 渲染页面题目下拉选择框（只展示教师下发作业，无内置固定题）
function renderProblemSelector() {
  const selector = document.getElementById('problemSelector');
  if (!selector) return;
  selector.innerHTML = '<option value="">请选择编程作业</option>';
  if (classAssignList.length === 0) return;
  classAssignList.forEach(assign => {
    const opt = document.createElement('option');
    opt.value = assign.problem.id;
    opt.textContent = assign.problem.title;
    selector.appendChild(opt);
  });
}

// 根据题目ID获取完整题目信息
function getAssignProblemById(pid) {
  const target = classAssignList.find(item => item.problem.id == pid);
  return target ? target.problem : null;
}

// 切换题目，加载对应初始代码模板
function changeProblemTemplate() {
  const sel = document.getElementById('problemSelector');
  const editor = document.getElementById('code');
  if (!sel || !editor) return;
  const pid = sel.value;
  if (!pid) {
    editor.value = '// 请先选择教师布置的编程题目';
    return;
  }
  const prob = getAssignProblemById(pid);
  editor.value = prob ? prob.codeTemplate : '// 题目加载失败';
}

// 保存进度到当前账号专属存储
function saveProgressData() {
  if (currentUserKey) {
    localStorage.setItem(currentUserKey, JSON.stringify(problemProgress));
  }
}

// 标记题目完成 + 进度更新（使用教师下发题目唯一ID）
function markProblemCompleted(problemId) {
  if (!problemProgress[problemId]) {
    problemProgress[problemId] = true;
    saveProgressData();

    if (window.updateProgressDisplay) {
      window.updateProgressDisplay();
    }

    playSuccessSound();

    const completedCount = Object.values(problemProgress).filter(Boolean).length;
    const totalCount = classAssignList.length;
    if (totalCount > 0 && completedCount === totalCount) {
      triggerCelebrationAnimation();
      alert('🎉 恭喜你完成本班所有布置题目！');
    } else {
      triggerSimpleCelebration();
    }
  }
}

// 播放成功音效
function playSuccessSound() {
  const sound = document.getElementById('successSound');
  if (sound) {
    try {
      sound.currentTime = 0;
      sound.play();
    } catch (e) {
      console.log('音效播放失败（浏览器限制）：', e);
    }
  }
}

// 显示加载动画
function showLoadingAnimation() {
  const loading = document.getElementById('loadingAnimation');
  if (loading) loading.style.display = 'block';
}

// 隐藏加载动画
function hideLoadingAnimation() {
  const loading = document.getElementById('loadingAnimation');
  if (loading) loading.style.display = 'none';
}

// 全屏庆祝动画（完成班级全部布置题目）
function triggerCelebrationAnimation() {
  const container = document.getElementById('celebrationAnimation');
  if (!container) return;

  container.style.display = 'block';
  container.innerHTML = '';

  for (let i = 0; i < 50; i++) {
    const confetti = document.createElement('div');
    confetti.className = 'confetti';
    const colors = ['#f2d74e', '#95c3de', '#ff9a91', '#97d5a8', '#c994e1'];
    confetti.style.background = colors[Math.floor(Math.random() * colors.length)];
    confetti.style.left = `${Math.random() * 100}%`;
    confetti.style.width = `${5 + Math.random() * 10}px`;
    confetti.style.height = `${5 + Math.random() * 10}px`;
    confetti.style.animationDelay = `${Math.random() * 2}s`;
    confetti.style.animationDuration = `${3 + Math.random() * 2}s`;

    container.appendChild(confetti);
  }

  setTimeout(() => container.style.display = 'none', 10000);
}

// 简单庆祝动画（完成单道布置题目）
function triggerSimpleCelebration() {
  const progressContainer = document.getElementById('progressContainer');
  if (progressContainer) {
    progressContainer.style.transform = 'scale(1.05)';
    progressContainer.style.transition = 'transform 0.3s ease';
    setTimeout(() => progressContainer.style.transform = 'scale(1)', 300);
  }
}

// 全局runCode函数：核心运行逻辑（适配教师下发动态题目，移除固定题库）
async function runCode() {
  const codeEditor = document.getElementById('code');
  const output = document.getElementById('output');
  const problemSelector = document.getElementById('problemSelector');
  const code = codeEditor.value;
  const problemId = problemSelector?.value;

  if (!problemId) {
    output.innerHTML = `<p style="color: #c62828;">❌ 请先选择教师布置的编程作业</p>`;
    return;
  }

  const targetProb = getAssignProblemById(problemId);
  if (!targetProb) {
    output.innerHTML = `<p style="color: #c62828;">❌ 题目数据不存在，请刷新页面重新加载作业</p>`;
    return;
  }

  // 前置校验
  const checkResult = window.preCheckBeforeRun(problemId, code);
  if (!checkResult.pass) {
    output.innerHTML = `<p style="color: #c62828;">❌ ${checkResult.message}</p>`;
    return;
  }

  // 初始化
  showLoadingAnimation();
  output.innerHTML = "";

  // 校验云环境
  if (!window.cloudDb) {
    hideLoadingAnimation();
    output.innerHTML += `<p style="color: #c62828;">❌ 云环境未初始化，请先点击「测试云连接」按钮！</p>`;
    alert('❌ 请先点击「测试云连接」完成云开发初始化！');
    return;
  }

  // 模拟执行（使用教师下发题目预期输出）
  let simulationResult = null;
  try {
    const codeSimulator = window.codeSimulator || new CodeSimulator();
    simulationResult = codeSimulator.simulateDynamicExecution(code, targetProb.expectedOutput);

    renderSimulationResult(output, simulationResult, targetProb);

    if (simulationResult.success && simulationResult.score === 100) {
      markProblemCompleted(problemId);
    }
  } catch (simErr) {
    output.innerHTML += `<p style="color: #c62828;">❌ 代码模拟执行失败：${simErr.message}</p>`;
    console.error('代码模拟执行失败', simErr);
  } finally {
    hideLoadingAnimation();
  }

  // 构造提交记录
  const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
  const realAccount = currentUser.account || '';
  const realName = currentUser.name || '';
  const realClassCode = currentUser.classCode || '';

  const submitData = {
    account: realAccount,
    name: realName,
    className: userInfo.className,
    classCode: realClassCode,
    age: Math.floor(Math.random() * 5) + 18,
    createTime: new Date(),
    isTestData: !realAccount,
    problemId: problemId,
    problemTitle: targetProb.title,
    userCode: code,
    simulationResult: simulationResult ? {
      success: simulationResult.success,
      score: simulationResult.score,
      output: simulationResult.output,
      expectedOutput: simulationResult.expectedOutput,
      errors: simulationResult.errors,
      feedback: simulationResult.feedback,
      completed: simulationResult.success && simulationResult.score === 100
    } : null
  };

  // 本地提交存储去重
  let allSubmits = JSON.parse(localStorage.getItem('students_submit') || '[]');
  allSubmits = allSubmits.filter(item =>
    !(item.account === submitData.account && item.problemId === submitData.problemId)
  );
  allSubmits.push(submitData);
  localStorage.setItem('students_submit', JSON.stringify(allSubmits));

  // 同步云提交记录
  await saveStudentSubmitData(submitData);
}

// 渲染模拟执行结果（动态教师下发题目）
function renderSimulationResult(output, result, prob) {
  let simHtml = `
<hr style="border: 1px solid #eee; margin: 10px 0;">
<h4>🔍 代码模拟执行分析（题目：${prob.title}）</h4>
`;

  simHtml += result.success
    ? `<p style="color: #2e7d32;">✅ 模拟执行成功</p>`
    : `<p style="color: #c62828;">❌ 模拟执行失败</p>`;

  simHtml += `
<div style="margin: 8px 0;">
  <p>💻 模拟输出：<strong>${result.output || '无'}</strong></p>
  <p>🎯 预期输出：<strong>${result.expectedOutput || '无'}</strong></p>
</div>
`;

  simHtml += `<div style="color: #1976d2; margin: 8px 0;">
    🕒 执行时间：${result.execTime.toFixed(4)}秒 | 
    📦 内存使用：${result.memoryUsed}KB | 
    🏆 得分：${result.score}/100
</div>`;

  simHtml += `<div style="background: #f3e5f5; padding: 8px; border-radius: 4px; margin: 8px 0;">
    💡 反馈：${result.feedback}
</div>`;

  if (result.errors.length > 0) {
    simHtml += `<div style="color: #c62828;">
      <p>❌ 错误列表：</p>
      <ul>${result.errors.map(err => `<li>${err}</li>`).join('')}</ul>
    </div>`;
  }

  if (result.warnings.length > 0) {
    simHtml += `<div style="color: #ff8f00; background: #fff8e1; padding: 8px; border-radius: 4px;">
      <p>⚠️ 警告列表：</p>
      <ul>${result.warnings.map(warn => `<li>${warn}</li>`).join('')}</ul>
    </div>`;
  }

  simHtml += `<div style="background: #e1f5fe; padding: 10px; border-radius: 4px; margin-top: 10px;">
    📝 下一步建议：${getSuggestion(result)}
  </div>`;

  output.innerHTML += simHtml;
}

// 通用建议函数，移除固定题目分支
function getSuggestion(result) {
  if (!result.success) {
    return '先修复代码中的红色错误提示，再重新运行测试';
  }
  if (result.score === 100) {
    return '全部输出匹配正确，完成本题，可切换下一道老师布置的作业';
  }
  return '对比模拟输出和预期输出，修改代码使打印内容完全一致';
}

/**
 * 保存学生提交数据到本地+云数据库
 * @param {object} submitData 提交数据对象
 */
async function saveStudentSubmitData(submitData) {
  if (window.cloudDbUtils) {
    try {
      await cloudDbUtils.add('submissions', submitData);
    } catch (e) {
      console.error("提交记录云同步失败", e);
      const output = document.getElementById('output');
      if (output) {
        output.innerHTML += `<p style="color: #ff8f00;">⚠️ 本地已保存，云端同步失败：${e.message}</p>`;
      }
    }
  }
}

/**
 * 同步班级信息到云数据库
 * @param {object} classData 班级数据对象
 */
async function syncClassToCloud(classData) {
  if (!window.cloudDbUtils) return;
  try {
    classData.teacherAccount = window.currentTeacher?.account || '';
    classData.teacherName = window.currentTeacher?.name || '';
    classData.createTime = new Date();
    await cloudDbUtils.add('classes', classData);
    console.log('✅ 班级信息写入云数据库成功');
  } catch (e) {
    console.error('❌ 班级信息云同步失败：', e);
  }
}

// ========== 学生绑定班级码（自动加载本班布置作业） ==========
window.bindStudentClassCode = async function(classCode) {
  if (!classCode) {
    alert('请输入有效的班级码！');
    return;
  }
  const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
  if (!currentUser.account) {
    alert('请先登录账号再绑定班级码！');
    return;
  }
  currentUser.classCode = classCode;
  localStorage.setItem('currentUser', JSON.stringify(currentUser));

  const classes = JSON.parse(localStorage.getItem('classes') || '[]');
  const targetClass = classes.find(cls => cls.code === classCode);
  if (!targetClass) {
    alert('❌ 不存在该班级码，请核对');
    return;
  }
  if (!targetClass.students.includes(currentUser.account)) {
    targetClass.students.push(currentUser.account);
    localStorage.setItem('classes', JSON.stringify(classes));
    if (window.cloudDbUtils) {
      const cloudClass = await cloudDbUtils.query('classes', { code: classCode });
      if (cloudClass.success && cloudClass.data[0]?._id) {
        await cloudDbUtils.update('classes', cloudClass.data[0]._id, { students: targetClass.students });
      }
    }
  }

  alert(`✅ 绑定班级【${targetClass.name}】成功，自动加载老师布置的编程作业`);
  await loadClassAssignProblems();
  renderProblemSelector();
  loadMyClassNotices();
  loadMyClass();
  loadMyClassOptions();
};

// ==============================================
// 班级、公告、排名、退出班级原有逻辑（无改动）
// ==============================================
window.toggleClassMembers = function() {
  const box = document.getElementById('classMembersBox');
  membersVisible = !membersVisible;
  box.style.display = membersVisible ? 'block' : 'none';
};

window.loadMyClass = function() {
  const user = JSON.parse(localStorage.getItem('currentUser') || '{}');
  const classes = JSON.parse(localStorage.getItem('classes') || '[]');
  const infoBox = document.getElementById('myClassInfo');
  const membersBox = document.getElementById('classMembersBox');
  const membersList = document.getElementById('classMembersList');

  if (!user.classCode) {
    infoBox.innerHTML = '<p class="empty-tip">请先输入班级码加入班级</p>';
    membersBox.style.display = 'none';
    return;
  }

  const myClass = classes.find(c => c.code === user.classCode);
  if (!myClass) {
    infoBox.innerHTML = '<p class="empty-tip">班级不存在或已删除</p>';
    membersBox.style.display = 'none';
    return;
  }

  infoBox.innerHTML = `
    <div class="class-item">
      <h4>${myClass.name}</h4>
      <p>班级码：<span style="font-weight:bold;color:#1976d2;">${myClass.code}</span></p>
      <p>班级人数：${myClass.students?.length || 0} 人</p>
      <div style="display:flex;gap:10px;margin-top:10px;">
        <button onclick="toggleClassMembers()" style="padding:6px 12px;background:#009688;color:white;border:none;border-radius:4px;">👥 查看班级成员</button>
        <button onclick="quitClass()" style="padding:6px 12px;background:#f44336;color:white;border:none;border-radius:4px;">退出班级</button>
      </div>
    </div>
  `;
  membersBox.style.display = 'none';

  const users = JSON.parse(localStorage.getItem('users') || '{}');
  let memberHtml = '';
  (myClass.students || []).forEach(account => {
    const u = users[account] || { name: '匿名学生' };
    memberHtml += `<div class="student-item ${account === user.account ? 'self-highlight' : ''}">${u.name}（${account}）</div>`;
  });
  membersList.innerHTML = memberHtml;
};

window.quitClass = async function() {
  if (!confirm('确定退出当前班级？将清空本班作业与公告')) return;
  const user = JSON.parse(localStorage.getItem('currentUser') || '{}');
  const oldCode = user.classCode;
  user.classCode = '';
  localStorage.setItem('currentUser', JSON.stringify(user));

  const classes = JSON.parse(localStorage.getItem('classes') || '[]');
  const cls = classes.find(c => c.code === oldCode);
  if (cls) {
    cls.students = cls.students.filter(s => s !== user.account);
    localStorage.setItem('classes', JSON.stringify(classes));
    if (window.cloudDbUtils) {
      const cloudCls = await cloudDbUtils.query('classes', { code: oldCode });
      if (cloudCls.success && cloudCls.data[0]?._id) {
        await cloudDbUtils.update('classes', cloudCls.data[0]._id, { students: cls.students });
      }
    }
  }

  // 清空班级作业列表
  classAssignList = [];
  renderProblemSelector();
  alert('已退出班级，请重新绑定班级码');
  loadMyClass();
  loadMyClassNotices();
  loadMyClassOptions();
};

window.loadMyClassOptions = function() {
  const sel = document.getElementById('homeClassSelector');
  const user = JSON.parse(localStorage.getItem('currentUser') || '{}');
  const classes = JSON.parse(localStorage.getItem('classes') || '[]');
  sel.innerHTML = '<option value="">-- 选择班级 --</option>';
  if (!user.classCode) return;
  const myCls = classes.find(c => c.code === user.classCode);
  if (myCls) {
    const opt = document.createElement('option');
    opt.value = myCls.code;
    opt.textContent = myCls.name;
    sel.appendChild(opt);
  }
};

window.loadClassRanking = function() {
  const classCode = document.getElementById('homeClassSelector').value;
  const listEl = document.getElementById('rankingList');
  if (!classCode) { listEl.innerHTML = '<p class="empty-tip">请先选择班级</p>'; return; }
  const classes = JSON.parse(localStorage.getItem('classes') || '[]');
  const cls = classes.find(c => c.code === classCode);
  if (!cls) { listEl.innerHTML = '<p class="empty-tip">班级不存在</p>'; return; }

  const allStudentAccounts = cls.students || [];
  const users = JSON.parse(localStorage.getItem('users') || '{}');
  const rankArr = [];
  const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');

  allStudentAccounts.forEach(account => {
    const uInfo = users[account] || { name: '未命名学生' };
    const stuKey = `student_${account}`;
    const stuProgress = JSON.parse(localStorage.getItem(stuKey) || '{}');
    const completeCnt = Object.values(stuProgress).filter(Boolean).length;
    const totalTask = classAssignList.length;
    const percent = totalTask === 0 ? 0 : Math.round((completeCnt / totalTask) * 100);
    rankArr.push({
      account,
      name: uInfo.name,
      complete: completeCnt,
      total: totalTask,
      percent
    });
  });

  rankArr.sort((a, b) => b.percent - a.percent);
  let html = '';
  rankArr.forEach((item, idx) => {
    html += `
    <div class="student-item ${item.account === currentUser.account ? 'self-highlight' : ''}">
      第${idx+1}名 ${item.name} 完成${item.complete}/${item.total}道作业 ${item.percent}%
    </div>
    `;
  });
  listEl.innerHTML = html || '<p class="empty-tip">暂无班级学生</p>';
};

window.loadMyClassNotices = function() {
  const user = JSON.parse(localStorage.getItem('currentUser') || '{}');
  const allNotices = JSON.parse(localStorage.getItem('notices') || '[]');
  noticeList = allNotices.filter(n => n.classCode === user.classCode);
  currentNoticePage = 1;
  noticeList.sort((a, b) => new Date(b.createTime) - new Date(a.createTime));
  renderCurrentNoticePage();
  checkNewNoticeBadge();
};

window.renderCurrentNoticePage = function() {
  const box = document.getElementById('noticeBox');
  const pageText = document.getElementById('noticePage');
  if (noticeList.length === 0) {
    box.innerHTML = '📭 本班暂无教师公告';
    pageText.textContent = '1/1';
    return;
  }
  const totalPage = Math.ceil(noticeList.length / noticePerPage);
  const startIdx = (currentNoticePage - 1) * noticePerPage;
  const targetNotice = noticeList[startIdx];
  box.innerHTML = `
  <div style="line-height:1.6;">
    <div style="font-size:13px;color:#666;margin-bottom:6px;">
      ${targetNotice.className} · 发布老师：${targetNotice.teacherName}
    </div>
    <div style="font-size:15px;">${targetNotice.content}</div>
    <div style="font-size:12px;color:#999;margin-top:8px;">
      ${new Date(targetNotice.createTime).toLocaleString()}
    </div>
  </div>
  `;
  pageText.textContent = `${currentNoticePage}/${totalPage}`;
};

window.prevNotice = function() {
  if (currentNoticePage > 1) {
    currentNoticePage--;
    renderCurrentNoticePage();
  }
};

window.nextNotice = function() {
  const total = Math.ceil(noticeList.length / noticePerPage);
  if (currentNoticePage < total) {
    currentNoticePage++;
    renderCurrentNoticePage();
  }
};

window.checkNewNoticeBadge = function() {
  const badge = document.getElementById('noticeBadge');
  const user = JSON.parse(localStorage.getItem('currentUser') || '{}');
  if (!user.classCode || noticeList.length === 0) {
    badge.style.display = 'none';
    return;
  }
  badge.style.display = 'inline';
};

// ==================== 弹窗、导出、云状态工具函数 ====================
function closeCodeModal() {
  document.getElementById('codeViewModal').style.display = 'none';
  window.currentViewStudent = '';
}

function exportStudentCode() {
  if (!window.currentViewStudent) return;
  const all = JSON.parse(localStorage.getItem('students_submit') || '[]');
  const list = all.filter(s => s.account === window.currentViewStudent && !s.isTestData);
  if (!list.length) { alert('无提交记录可导出'); return; }

  let txt = `${list[0].name} 编程作业提交记录\n账号：${window.currentViewStudent}\n班级：${list[0].className}\n\n`;
  list.forEach((s, i) => {
    const t = s.createTime instanceof Date ? s.createTime.toLocaleString() : s.createTime;
    txt += `===== 提交${i+1} 时间：${t} =====\n题目：${s.problemTitle}\n得分：${s.simulationResult?.score||0}\n代码：\n${s.userCode}\n\n`;
  });

  const blob = new Blob([txt], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${list[0].name}_编程作业记录.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

if (typeof updateCloudStatus === 'undefined') {
  window.updateCloudStatus = function(type, msg) {
    const cloudStatus = document.getElementById('cloudStatus');
    if (!cloudStatus) return;
    cloudStatus.className = type;
    cloudStatus.innerHTML = msg;
  };
}

// 暴露全局对外调用方法
window.runCode = runCode;
window.saveStudentSubmitData = saveStudentSubmitData;
window.syncClassToCloud = syncClassToCloud;
window.changeProblemTemplate = changeProblemTemplate;
window.loadClassAssignProblems = loadClassAssignProblems;
window.renderProblemSelector = renderProblemSelector;