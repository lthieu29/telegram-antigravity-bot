/**
 * Documentation Generator Module
 * Auto-generate README, API docs, changelog, diagrams
 */

const logger = require('./logger');

class DocsGenerator {
    constructor() {
        this.prompts = {
            readme: {
                name: 'README Generator',
                prompt: `<role>You are a technical writer who creates professional README files.</role>

<task>
Generate a comprehensive README.md for this project based on the project structure and code.
</task>

<instructions>
1. Analyze the project structure, package.json, and main source files
2. Create a README with these sections:
   - Project title and badges
   - Brief description (1-2 sentences)
   - Features list
   - Requirements/Prerequisites
   - Installation steps
   - Configuration (environment variables)
   - Usage examples
   - API reference (if applicable)
   - Project structure
   - Contributing guidelines
   - License
3. Use proper Markdown formatting
4. Include code examples where helpful
5. Make it professional and easy to follow
</instructions>

<output_format>
Output the complete README.md content in Markdown format.
Use Vietnamese for descriptions if the project has Vietnamese content, otherwise use English.
Include emojis for visual appeal.
</output_format>`,
                description: 'Tạo README.md cho project'
            },

            'api-docs': {
                name: 'API Documentation',
                prompt: `<role>You are an API documentation specialist.</role>

<task>
Generate API documentation for this project in OpenAPI/Swagger format or Markdown.
</task>

<instructions>
1. Scan the codebase for:
   - REST endpoints (Express, Fastify, etc.)
   - GraphQL schemas
   - WebSocket events
   - Exported functions/classes
2. For each endpoint/function, document:
   - Method and path (for REST)
   - Description
   - Parameters (path, query, body)
   - Request/Response examples
   - Error codes
   - Authentication requirements
3. Group by resource/module
4. Include example requests using curl or fetch
</instructions>

<output_format>
Respond in Vietnamese.

<tong_quan_api>
[Mô tả tổng quan về API]
</tong_quan_api>

<xac_thuc>
[Cách xác thực (nếu có)]
</xac_thuc>

<endpoints>
[Chi tiết từng endpoint với format:
### METHOD /path
- Mô tả
- Parameters
- Request body
- Response
- Ví dụ]
</endpoints>

<error_codes>
[Danh sách mã lỗi và ý nghĩa]
</error_codes>
</output_format>`,
                description: 'Tạo API documentation'
            },

            changelog: {
                name: 'Changelog Generator',
                prompt: `<role>You are a release manager who writes clear changelogs.</role>

<task>
Generate a CHANGELOG.md based on git history and code changes.
</task>

<instructions>
1. Analyze recent changes in the codebase
2. Group changes by type:
   - ✨ Features (Added)
   - 🐛 Bug Fixes (Fixed)
   - 💥 Breaking Changes
   - 🔧 Configuration
   - 📝 Documentation
   - 🎨 Style/Refactor
   - ⚡ Performance
   - 🔒 Security
3. Follow Keep a Changelog format (https://keepachangelog.com)
4. Use semantic versioning hints
5. Write clear, user-focused descriptions
</instructions>

<output_format>
Output in Markdown format following Keep a Changelog standard.
Use Vietnamese for descriptions.

# Changelog

## [Unreleased]
### ✨ Tính năng mới
### 🐛 Sửa lỗi
### 💥 Breaking Changes
### 🔧 Thay đổi khác
</output_format>`,
                description: 'Tạo CHANGELOG.md'
            },

            diagram: {
                name: 'Architecture Diagram',
                prompt: `<role>You are a software architect who creates clear system diagrams.</role>

<task>
Generate architecture diagrams for this project using Mermaid syntax.
</task>

<instructions>
1. Analyze the project structure and dependencies
2. Create diagrams for:
   - System architecture (components and their relationships)
   - Data flow (how data moves through the system)
   - Class/Module diagram (main classes and their relationships)
   - Sequence diagram (for key workflows)
3. Use Mermaid.js syntax for all diagrams
4. Keep diagrams clean and readable
5. Add labels and descriptions
</instructions>

<output_format>
Respond in Vietnamese for descriptions.

<kien_truc_tong_quan>
[Mô tả kiến trúc]

\`\`\`mermaid
graph TD
    A[Component A] --> B[Component B]
    ...
\`\`\`
</kien_truc_tong_quan>

<luong_du_lieu>
[Mô tả luồng dữ liệu]

\`\`\`mermaid
sequenceDiagram
    participant User
    participant System
    ...
\`\`\`
</luong_du_lieu>

<module_diagram>
[Mô tả các module]

\`\`\`mermaid
classDiagram
    class ModuleA {
        +method1()
        +method2()
    }
    ...
\`\`\`
</module_diagram>
</output_format>`,
                description: 'Tạo architecture diagrams (Mermaid)'
            },

            'project-summary': {
                name: 'Project Summary',
                prompt: `<role>You are a technical analyst who summarizes codebases.</role>

<task>
Provide a comprehensive summary of this project.
</task>

<instructions>
1. Analyze the entire project structure
2. Identify:
   - Main purpose and functionality
   - Tech stack (languages, frameworks, libraries)
   - Key components and their roles
   - Dependencies (from package.json, requirements.txt, etc.)
   - Configuration files and their purposes
   - Entry points
3. Highlight:
   - Code quality observations
   - Potential improvements
   - Missing documentation
   - Security considerations
</instructions>

<output_format>
Respond entirely in Vietnamese.

<tong_quan>
[Mô tả ngắn gọn project làm gì]
</tong_quan>

<tech_stack>
[Danh sách công nghệ sử dụng]
</tech_stack>

<cau_truc>
[Giải thích cấu trúc thư mục và vai trò từng phần]
</cau_truc>

<thanh_phan_chinh>
[Các component/module chính và chức năng]
</thanh_phan_chinh>

<danh_gia>
[Nhận xét về code quality, điểm mạnh, điểm cần cải thiện]
</danh_gia>
</output_format>`,
                description: 'Tóm tắt tổng quan project'
            }
        };
    }

    /**
     * Get prompt for documentation command
     * @param {string} cmd - Command name (readme, api-docs, changelog, diagram)
     * @param {string} context - Additional context
     */
    getPrompt(cmd, context = '') {
        const command = this.prompts[cmd.toLowerCase()];
        if (!command) return null;

        let prompt = command.prompt;
        
        if (context) {
            prompt += `\n\n<additional_context>\n${context}\n</additional_context>`;
        }

        return prompt;
    }

    /**
     * Check if command exists
     */
    exists(cmd) {
        return cmd.toLowerCase() in this.prompts;
    }

    /**
     * Get command info
     */
    getInfo(cmd) {
        return this.prompts[cmd.toLowerCase()] || null;
    }

    /**
     * List all documentation commands
     */
    listAll() {
        return Object.entries(this.prompts).map(([key, cmd]) => ({
            command: `/${key}`,
            name: cmd.name,
            description: cmd.description
        }));
    }

    /**
     * Format help text for documentation commands
     */
    formatHelp() {
        const lines = ['📚 *Documentation Commands:*\n'];
        for (const [key, cmd] of Object.entries(this.prompts)) {
            lines.push(`/${key} - ${cmd.description}`);
        }
        lines.push('\n💡 Các command này sẽ phân tích project đang mở và tạo documentation tự động.');
        return lines.join('\n');
    }
}

module.exports = new DocsGenerator();
