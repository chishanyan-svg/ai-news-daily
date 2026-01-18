#!/bin/bash

# AI新闻日报快速设置脚本

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}  AI新闻日报 - 快速设置${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# 检查.env文件
if [ -f ".env" ]; then
    echo -e "${YELLOW}警告: .env文件已存在${NC}"
    read -p "是否要重新配置? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo "跳过配置"
        exit 0
    fi
fi

# 创建.env文件
echo -e "${GREEN}=== 配置环境变量 ===${NC}"
echo ""

# SMTP配置
echo "SMTP邮件配置"
read -p "SMTP服务器 (默认: smtp.qq.com): " SMTP_HOST
SMTP_HOST=${SMTP_HOST:-smtp.qq.com}

read -p "SMTP端口 (默认: 587): " SMTP_PORT
SMTP_PORT=${SMTP_PORT:-587}

read -p "SMTP用户 (邮箱地址): " SMTP_USER

read -sp "SMTP密码/授权码: " SMTP_PASS
echo ""

read -p "发件人名称 (默认: AI新闻日报): " MAIL_FROM_NAME
MAIL_FROM_NAME=${MAIL_FROM_NAME:-AI新闻日报}

read -p "收件邮箱 (默认: 745958484@qq.com): " MAIL_TO
MAIL_TO=${MAIL_TO:-745958484@qq.com}

echo ""
echo "部署URL配置"
read -p "H5页面部署URL (例如: https://username.github.io/ai-news-daily/): " DEPLOY_URL

echo ""
echo "可选配置：LLM API（用于生成更优摘要）"
read -p "是否配置OpenAI API? (y/N): " -n 1 -r
echo
USE_LLM=$REPLY

OPENAI_API_KEY=""
OPENAI_API_BASE="https://api.openai.com/v1"
OPENAI_MODEL="gpt-3.5-turbo"

if [[ $USE_LLM =~ ^[Yy]$ ]]; then
    read -p "OpenAI API Key: " OPENAI_API_KEY
    read -p "API Base (默认: https://api.openai.com/v1): " OPENAI_API_BASE_TEMP
    OPENAI_API_BASE=${OPENAI_API_BASE_TEMP:-https://api.openai.com/v1}
    read -p "模型名称 (默认: gpt-3.5-turbo): " OPENAI_MODEL_TEMP
    OPENAI_MODEL=${OPENAI_MODEL_TEMP:-gpt-3.5-turbo}
fi

# 写入.env文件
cat > .env << EOF
# SMTP邮件配置
SMTP_HOST=$SMTP_HOST
SMTP_PORT=$SMTP_PORT
SMTP_USER=$SMTP_USER
SMTP_PASS=$SMTP_PASS
MAIL_FROM_NAME=$MAIL_FROM_NAME
MAIL_TO=$MAIL_TO

# 部署URL
DEPLOY_URL=$DEPLOY_URL

# LLM API配置（可选）
EOF

if [ -n "$OPENAI_API_KEY" ]; then
    cat >> .env << EOF
OPENAI_API_KEY=$OPENAI_API_KEY
OPENAI_API_BASE=$OPENAI_API_BASE
OPENAI_MODEL=$OPENAI_MODEL
EOF
fi

cat >> .env << EOF

# 抓取配置
TIME_WINDOW_HOURS=48
TOP_N=10
EOF

echo ""
echo -e "${GREEN}✓ .env文件已创建${NC}"
echo ""

# 安装依赖
echo -e "${GREEN}=== 安装依赖 ===${NC}"
npm install

echo ""
echo -e "${GREEN}=== 初始化数据库 ===${NC}"
echo "本项目使用SQLite数据库，将在首次运行时自动创建"

echo ""
echo -e "${GREEN}=== 编译项目 ===${NC}"
npm run build

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  设置完成！${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "下一步："
echo "  1. 测试运行: npm run test"
echo "  2. 完整运行: npm run daily"
echo "  3. 部署: npm run deploy:gh"
echo ""
echo "更多信息请查看 README.md"
