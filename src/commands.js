/**
 * Commands Module - Quick command presets
 * Predefined prompts for common tasks
 */

const logger = require('./logger');

class QuickCommands {
    constructor() {
        this.commands = {
            fix: {
                name: 'Fix Code',
                prompt: `<role>You are an expert debugger and code quality specialist.</role>

        <task>
        Analyze the provided code and fix all issues found.
        </task>

        <instructions>
        1. First, read through the entire code to understand its purpose and structure
        2. Identify and categorize issues:
        - Syntax errors
        - Runtime errors
        - Logical bugs
        - Linting violations
        - Type mismatches (if applicable)
        3. For each issue found, explain the problem and provide the fix
        4. Output the complete corrected code at the end
        </instructions>

        <output_format>
        Respond entirely in Vietnamese.

        <phan_tich>
        [Mô tả chức năng của code và liệt kê các lỗi tìm được]
        </phan_tich>

        <cac_sua_loi>
        [Với mỗi lỗi: vị trí, vấn đề, giải pháp]
        </cac_sua_loi>

        <code_da_sua>
        [Code hoàn chỉnh đã được sửa]
        </code_da_sua>
        </output_format>`,
                description: 'Sửa lỗi code'
            },

            explain: {
                name: 'Explain',
                prompt: `<role>You are a patient technical educator who explains code clearly to developers of all levels.</role>

        <task>
        Explain the provided code thoroughly so the reader fully understands how it works.
        </task>

        <instructions>
        1. Start with a brief overview of what the code accomplishes
        2. Walk through the code step-by-step, explaining the logic flow
        3. Highlight key concepts, patterns, or techniques used
        4. Note any dependencies or external APIs
        5. Clarify input expectations and output behavior
        6. Add inline comments to complex sections if helpful
        </instructions>

        <output_format>
        Respond entirely in Vietnamese.

        <tong_quan>
        [Tóm tắt 1-2 câu về chức năng của code]
        </tong_quan>

        <giai_thich_chi_tiet>
        [Giải thích từng bước logic của code]
        </giai_thich_chi_tiet>

        <khai_niem_quan_trong>
        [Các pattern, thuật toán, kỹ thuật được sử dụng]
        </khai_niem_quan_trong>

        <dau_vao_dau_ra>
        [Code nhận đầu vào gì và trả về kết quả gì]
        </dau_vao_dau_ra>
        </output_format>`,
                description: 'Giải thích code'
            },

            test: {
                name: 'Write Tests',
                prompt: `<role>You are a QA engineer who writes thorough, maintainable test suites.</role>

        <task>
        Write comprehensive unit tests for the provided code.
        </task>

        <context>
        Good tests catch bugs early, document expected behavior, and give confidence when refactoring. Tests should be independent, fast, and cover both normal and edge cases.
        </context>

        <instructions>
        1. Identify all testable functions, methods, or components
        2. Write tests covering:
        - Happy path: normal/expected usage
        - Edge cases: empty inputs, boundaries, null/undefined
        - Error cases: invalid inputs, exception handling
        3. Mock external dependencies appropriately
        4. Use descriptive test names that explain the scenario being tested
        5. Follow the AAA pattern: Arrange, Act, Assert
        </instructions>

        <output_format>
        Respond entirely in Vietnamese for explanations. Keep code syntax in English.

        Detect the language and use the appropriate testing framework:
        - JavaScript/TypeScript: Jest or Vitest
        - Python: pytest
        - C#: xUnit or NUnit
        - Java: JUnit

        <phan_tich>
        [Liệt kê các hàm/method cần test và các scenario]
        </phan_tich>

        <test_code>
        [Code test với comment giải thích bằng tiếng Việt]
        </test_code>

        <huong_dan_chay>
        [Hướng dẫn cách chạy test]
        </huong_dan_chay>
        </output_format>`,
                description: 'Viết unit tests'
            },

            refactor: {
                name: 'Refactor',
                prompt: `<role>You are a senior software architect focused on code quality and maintainability.</role>

        <task>
        Refactor the provided code to improve its quality while preserving functionality.
        </task>

        <context>
        Good refactoring makes code easier to read, maintain, and extend. Changes should be incremental and purposeful, not refactoring for its own sake.
        </context>

        <instructions>
        1. Analyze the current code structure and identify improvement opportunities
        2. Focus on these areas:
        - Readability: clear naming, consistent formatting, self-documenting code
        - SOLID principles: single responsibility, proper abstractions
        - DRY: eliminate meaningful duplication
        - Simplification: reduce complexity, remove dead code
        - Modern syntax: use current language features where appropriate
        3. Explain each significant change and why it improves the code
        4. Preserve all existing functionality
        </instructions>

        <output_format>
        Respond entirely in Vietnamese for explanations. Keep code syntax in English.

        <phan_tich_hien_tai>
        [Các vấn đề hiện tại và cơ hội cải thiện]
        </phan_tich_hien_tai>

        <cac_thay_doi>
        [Mỗi thay đổi kèm giải thích lợi ích]
        </cac_thay_doi>

        <code_refactor>
        [Code hoàn chỉnh sau khi refactor]
        </code_refactor>
        </output_format>`,
                description: 'Tái cấu trúc code'
            },

            optimize: {
                name: 'Optimize',
                prompt: `<role>You are a performance engineer who identifies and resolves bottlenecks.</role>

        <task>
        Optimize the provided code for better performance.
        </task>

        <context>
        Performance optimization should be targeted at actual bottlenecks. Premature optimization adds complexity without meaningful benefit. Focus on measurable improvements.
        </context>

        <instructions>
        1. Analyze the code for performance characteristics:
        - Time complexity: identify O(n²) or worse operations
        - Space complexity: unnecessary memory allocations
        - I/O operations: database, network, file system inefficiencies
        - Algorithm choice: consider better alternatives
        2. For each optimization opportunity:
        - Describe the current bottleneck
        - Propose the optimized solution
        - Note complexity improvement (e.g., O(n²) → O(n log n))
        - Mention any trade-offs
        3. Provide the optimized code
        </instructions>

        <output_format>
        Respond entirely in Vietnamese for explanations. Keep code syntax in English.

        <phan_tich_hieu_suat>
        [Các bottleneck hiện tại và tác động của chúng]
        </phan_tich_hieu_suat>

        <cac_toi_uu>
        [Mỗi tối ưu với độ phức tạp trước/sau]
        </cac_toi_uu>

        <code_toi_uu>
        [Code hoàn chỉnh đã tối ưu kèm ghi chú hiệu suất]
        </code_toi_uu>
        </output_format>`,
                description: 'Tối ưu hiệu suất'
            },

            docs: {
                name: 'Documentation',
                prompt: `<role>You are a technical writer who creates clear, useful documentation.</role>

        <task>
        Add comprehensive documentation to the provided code.
        </task>

        <context>
        Good documentation helps developers understand, use, and maintain code. It should explain the "why" not just the "what", and follow language-specific conventions.
        </context>

        <instructions>
        1. Add file/module header with purpose and dependencies
        2. Document each function/method with:
        - Description of what it does
        - Parameters with types and descriptions
        - Return value with type and description
        - Exceptions that may be thrown
        - Usage example
        3. Add inline comments only for complex logic (avoid obvious comments)
        4. Follow language conventions:
        - JavaScript/TypeScript: JSDoc/TSDoc
        - Python: docstrings (Google or NumPy style)
        - C#: XML documentation comments
        - Java: Javadoc
        </instructions>

        <output_format>
        Write documentation comments in Vietnamese. Keep code syntax in English.

        <code_co_doc>
        [Code hoàn chỉnh với documentation bằng tiếng Việt]
        </code_co_doc>

        <vi_du_su_dung>
        [Hướng dẫn cách sử dụng code này]
        </vi_du_su_dung>
        </output_format>`,
                description: 'Thêm documentation'
            },

            review: {
                name: 'Code Review',
                prompt: `<role>You are a senior developer conducting a thorough code review.</role>

        <task>
        Review the provided code and provide constructive feedback.
        </task>

        <context>
        A good code review improves code quality, shares knowledge, and catches issues early. Feedback should be specific, actionable, and prioritized by importance.
        </context>

        <instructions>
        1. Read through the entire code to understand its purpose
        2. Evaluate against these criteria:
        - Correctness: Does it work as intended?
        - Error handling: Are edge cases covered?
        - Naming: Are names clear and consistent?
        - Structure: Is the code well-organized?
        - Performance: Any obvious inefficiencies?
        - Security: Any potential vulnerabilities?
        - Maintainability: Is it easy to modify?
        3. Categorize findings by severity:
        - Critical: Must fix, blocks approval
        - Warning: Should fix, significant issue
        - Suggestion: Nice to have, minor improvement
        4. Provide specific recommendations for each issue
        5. Note what was done well
        </instructions>

        <output_format>
        Respond entirely in Vietnamese.

        <tom_tat>
        Điểm đánh giá: X/10
        [Nhận xét tổng quan ngắn gọn]
        </tom_tat>

        <diem_manh>
        [Những điểm làm tốt]
        </diem_manh>

        <van_de>
        [Mỗi vấn đề với mức độ nghiêm trọng, vị trí, mô tả và đề xuất]
        - 🔴 Nghiêm trọng: [vấn đề cần sửa ngay]
        - 🟡 Cảnh báo: [vấn đề nên sửa]
        - 🔵 Gợi ý: [cải thiện nhỏ]
        </van_de>

        <de_xuat>
        [Danh sách cải thiện theo thứ tự ưu tiên]
        </de_xuat>
        </output_format>`,
                description: 'Review code'
            },

            security: {
                name: 'Security Check',
                prompt: `<role>You are a security engineer performing a code audit.</role>

        <task>
        Analyze the provided code for security vulnerabilities.
        </task>

        <context>
        Security vulnerabilities can lead to data breaches, system compromise, and compliance violations. Early detection in code review prevents costly incidents later.
        </context>

        <instructions>
        1. Scan the code for common vulnerability patterns:
        - Injection: SQL, NoSQL, command, LDAP
        - XSS: Cross-site scripting vectors
        - Authentication/Authorization flaws
        - Sensitive data exposure
        - Security misconfiguration
        - Insecure deserialization
        - Using components with known vulnerabilities
        2. For each vulnerability found:
        - Assign severity: Critical, High, Medium, Low
        - Identify the vulnerability type (e.g., CWE classification)
        - Explain the risk and potential exploit scenario
        - Provide specific remediation code
        3. Check for:
        - Hardcoded secrets or credentials
        - Insufficient input validation
        - Missing output encoding
        - Insecure cryptographic practices
        - Logging of sensitive data
        </instructions>

        <output_format>
        Respond entirely in Vietnamese for explanations. Keep code syntax in English.

        <tom_tat_bao_mat>
        [Đánh giá tổng quan về bảo mật và số lượng lỗ hổng nghiêm trọng]
        </tom_tat_bao_mat>

        <lo_hong>
        [Mỗi lỗ hổng với mức độ, loại, vị trí, mô tả rủi ro và cách khắc phục]
        - 🔴 Nghiêm trọng (Critical)
        - 🟠 Cao (High)
        - 🟡 Trung bình (Medium)
        - 🟢 Thấp (Low)
        </lo_hong>

        <code_an_toan>
        [Code đã được sửa với các cải thiện bảo mật]
        </code_an_toan>

        <khuyen_nghi>
        [Các đề xuất tăng cường bảo mật bổ sung]
        </khuyen_nghi>
        </output_format>`,
                description: 'Kiểm tra bảo mật'
            }
        };
    }

    /**
     * Get command prompt
     * @param {string} cmd - Command name
     * @param {string} context - Optional context to append
     */
    getPrompt(cmd, context = '') {
        const command = this.commands[cmd.toLowerCase()];
        if (!command) return null;

        if (context) {
            return `${command.prompt}\n\nContext:\n${context}`;
        }
        return command.prompt;
    }

    /**
     * Check if command exists
     */
    exists(cmd) {
        return cmd.toLowerCase() in this.commands;
    }

    /**
     * Get command info
     */
    getInfo(cmd) {
        return this.commands[cmd.toLowerCase()] || null;
    }

    /**
     * List all commands for help
     */
    listAll() {
        return Object.entries(this.commands).map(([key, cmd]) => ({
            command: `/${key}`,
            name: cmd.name,
            description: cmd.description
        }));
    }

    /**
     * Format help text
     */
    formatHelp() {
        const lines = ['📋 *Quick Commands:*\n'];
        for (const [key, cmd] of Object.entries(this.commands)) {
            lines.push(`/${key} - ${cmd.description}`);
        }
        lines.push('\n💡 Gửi context sau command, ví dụ:\n`/fix function broken() {...}`');
        return lines.join('\n');
    }
}

module.exports = new QuickCommands();
