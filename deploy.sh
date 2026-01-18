#!/bin/bash

# AI新闻日报部署脚本
# 支持：GitHub Pages / Cloudflare Pages / Vercel

set -e

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 项目根目录
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_ROOT"

# 帮助信息
show_help() {
    cat << EOF
AI新闻日报部署脚本

用法: ./deploy.sh [选项]

选项:
    -h, --help          显示帮助信息
    -p, --platform      部署平台 (gh-pages|cloudflare|vercel)
    -b, --build         仅构建，不部署
    -t, --test          测试模式（不发送邮件）

示例:
    ./deploy.sh -p gh-pages        # 部署到 GitHub Pages
    ./deploy.sh -p cloudflare      # 部署到 Cloudflare Pages
    ./deploy.sh -b                 # 仅构建
    ./deploy.sh -t                 # 测试模式

EOF
}

# 默认参数
PLATFORM=""
BUILD_ONLY=false
TEST_MODE=false

# 解析参数
while [[ $# -gt 0 ]]; do
    case $1 in
        -h|--help)
            show_help
            exit 0
            ;;
        -p|--platform)
            PLATFORM="$2"
            shift 2
            ;;
        -b|--build)
            BUILD_ONLY=true
            shift
            ;;
        -t|--test)
            TEST_MODE=true
            shift
            ;;
        *)
            echo -e "${RED}未知参数: $1${NC}"
            show_help
            exit 1
            ;;
    esac
done

# 检查环境变量
check_env() {
    if [ ! -f ".env" ]; then
        echo -e "${RED}错误: .env 文件不存在${NC}"
        echo "请先复制 .env.example 为 .env 并填写配置"
        exit 1
    fi

    source .env

    if [ -z "$SMTP_HOST" ] || [ -z "$SMTP_USER" ] || [ -z "$SMTP_PASS" ]; then
        echo -e "${YELLOW}警告: SMTP配置不完整，将无法发送邮件${NC}"
    fi
}

# 构建项目
build() {
    echo -e "${GREEN}=== 步骤 1/3: 安装依赖 ===${NC}"
    npm install

    echo -e "${GREEN}=== 步骤 2/3: 编译TypeScript ===${NC}"
    npm run build

    echo -e "${GREEN}=== 步骤 3/3: 运行抓取 ===${NC}"
    if [ "$TEST_MODE" = true ]; then
        node dist/main.js --test
    else
        node dist/main.js
    fi

    echo -e "${GREEN}✓ 构建完成${NC}"
    echo "  生成的文件: dist/daily.html"
}

# 部署到 GitHub Pages
deploy_gh_pages() {
    echo -e "${GREEN}=== 部署到 GitHub Pages ===${NC}"

    # 检查git状态
    if ! git rev-parse --git-dir > /dev/null 2>&1; then
        echo -e "${RED}错误: 不是git仓库${NC}"
        exit 1
    fi

    # 检查gh-pages分支是否存在
    if git rev-parse --verify --quiet gh-pages; then
        echo "gh-pages分支已存在"
    else
        echo "创建orphan gh-pages分支..."
        git checkout --orphan gh-pages
        git rm -rf .
        touch .gitkeep
        git commit -m "Initial gh-pages branch"
        git checkout main
    fi

    # 临时保存dist内容到gh-pages
    echo "部署dist目录到gh-pages分支..."

    # 创建临时目录
    TMP_DIR=$(mktemp -d)
    cp -r dist/* "$TMP_DIR/"

    # 切换到gh-pages分支
    git checkout gh-pages

    # 清空旧内容（保留.git目录）
    find . -maxdepth 1 ! -name '.git' ! -name '.' ! -name '..' -exec rm -rf {} +

    # 复制新内容
    cp -r "$TMP_DIR"/* .

    # 提交
    git add .
    git commit -m "Deploy $(date +%Y-%m-%d)" || echo "没有新内容需要提交"

    # 切回main分支
    git checkout main

    # 清理临时目录
    rm -rf "$TMP_DIR"

    echo -e "${GREEN}✓ 已部署到gh-pages分支${NC}"
    echo "  请推送: git push origin gh-pages"
}

# 部署到 Cloudflare Pages
deploy_cloudflare() {
    echo -e "${GREEN}=== 部署到 Cloudflare Pages ===${NC}"

    if ! command -v wrangler &> /dev/null; then
        echo -e "${RED}错误: wrangler未安装${NC}"
        echo "  请运行: npm install -g wrangler"
        exit 1
    fi

    echo "登录Cloudflare（如未登录）..."
    wrangler login

    echo "部署dist目录..."
    wrangler pages deploy dist --project-name=ai-news-daily

    echo -e "${GREEN}✓ 已部署到 Cloudflare Pages${NC}"
}

# 部署到 Vercel
deploy_vercel() {
    echo -e "${GREEN}=== 部署到 Vercel ===${NC}"

    if ! command -v vercel &> /dev/null; then
        echo -e "${RED}错误: vercel未安装${NC}"
        echo "  请运行: npm install -g vercel"
        exit 1
    fi

    echo "部署dist目录..."
    vercel --prod

    echo -e "${GREEN}✓ 已部署到 Vercel${NC}"
}

# 主流程
main() {
    check_env
    build

    if [ "$BUILD_ONLY" = true ]; then
        echo -e "${GREEN}=== 构建完成（未部署） ===${NC}"
        exit 0
    fi

    # 根据平台部署
    case "$PLATFORM" in
        gh-pages)
            deploy_gh_pages
            ;;
        cloudflare)
            deploy_cloudflare
            ;;
        vercel)
            deploy_vercel
            ;;
        "")
            echo -e "${YELLOW}未指定部署平台${NC}"
            echo "可用平台: gh-pages, cloudflare, vercel"
            echo "示例: ./deploy.sh -p gh-pages"
            ;;
        *)
            echo -e "${RED}未知平台: $PLATFORM${NC}"
            echo "可用平台: gh-pages, cloudflare, vercel"
            exit 1
            ;;
    esac
}

main
