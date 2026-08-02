const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// ============================================================
// 核心：密码存储在后端，源码中完全不可见
// 可改为从环境变量或数据库读取
// ============================================================
const CORRECT_PASSWORD = '373737';  // ← 只有这里能看到，前端完全不知道

// 预计算哈希（提升性能）
const TARGET_HASH = crypto.createHash('sha256').update(CORRECT_PASSWORD).digest('hex');

// 密码长度（用于前端显示）
const PASSWORD_LENGTH = CORRECT_PASSWORD.length;

// 获取密码长度（前端需要知道长度来显示）
app.get('/api/metadata', (req, res) => {
    res.json({
        length: PASSWORD_LENGTH,
        // 不返回哈希，不返回任何密码相关信息
    });
});

// 核心验证接口
app.post('/api/guess', (req, res) => {
    const { guess } = req.body;
    
    // 验证输入
    if (!guess || typeof guess !== 'string') {
        return res.status(400).json({
            correct: false,
            error: '请输入有效密码'
        });
    }

    // 限制长度防止攻击
    if (guess.length > 64) {
        return res.status(400).json({
            correct: false,
            error: '密码太长（最多64字符）'
        });
    }

    // 计算猜测的哈希
    const guessHash = crypto.createHash('sha256').update(guess).digest('hex');
    const isCorrect = (guessHash === TARGET_HASH);

    // 构建反馈信息（不暴露密码）
    const response = {
        correct: isCorrect,
        attempts: 1, // 前端自己计数，这里只做验证
    };

    if (!isCorrect) {
        // 提供有用的反馈：长度匹配 + 字符匹配率
        const feedback = {
            lengthMatch: guess.length === PASSWORD_LENGTH,
            targetLength: PASSWORD_LENGTH,
            // 计算字符匹配度（仅当长度相同时）
            matchRate: 0,
        };

        if (guess.length === PASSWORD_LENGTH) {
            let matchCount = 0;
            for (let i = 0; i < guess.length; i++) {
                if (i < CORRECT_PASSWORD.length && guess[i] === CORRECT_PASSWORD[i]) {
                    matchCount++;
                }
            }
            feedback.matchRate = Math.round((matchCount / PASSWORD_LENGTH) * 100);
            feedback.matchCount = matchCount;
        }

        response.feedback = feedback;
    }

    res.json(response);
});

// 健康检查
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 启动服务器
app.listen(PORT, () => {
    console.log(`🔐 密码破译服务器运行在 http://localhost:${PORT}`);
    console.log(`📌 密码长度: ${PASSWORD_LENGTH}`);
    console.log(`🔒 哈希: ${TARGET_HASH.substring(0, 16)}... (仅管理员可见)`);
});