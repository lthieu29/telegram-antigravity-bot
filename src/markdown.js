/**
 * Markdown Module - Convert AI markdown to Telegram format
 * Telegram supports: bold, italic, code, pre, links
 */

class MarkdownFormatter {
    constructor() {
        // Telegram max message length
        this.MAX_LENGTH = 4000;
    }

    /**
     * Convert markdown to Telegram MarkdownV2 format
     * @param {string} text - Raw markdown text
     * @returns {string} - Telegram formatted text
     */
    toTelegram(text) {
        if (!text) return '';

        let result = text;

        // Escape special characters for MarkdownV2 (except those we'll format)
        // Must escape: _ * [ ] ( ) ~ ` > # + - = | { } . !
        const escapeChars = (str) => {
            return str.replace(/([_*\[\]()~`>#+\-=|{}.!\\])/g, '\\$1');
        };

        // First, extract and protect code blocks
        const codeBlocks = [];
        result = result.replace(/```(\w*)\n?([\s\S]*?)```/g, (match, lang, code) => {
            const index = codeBlocks.length;
            codeBlocks.push({ lang, code: code.trim() });
            return `__CODEBLOCK_${index}__`;
        });

        // Extract inline code
        const inlineCodes = [];
        result = result.replace(/`([^`]+)`/g, (match, code) => {
            const index = inlineCodes.length;
            inlineCodes.push(code);
            return `__INLINECODE_${index}__`;
        });

        // Escape special characters in remaining text
        result = escapeChars(result);

        // Convert markdown formatting
        // Bold: **text** or __text__
        result = result.replace(/\\\*\\\*(.+?)\\\*\\\*/g, '*$1*');
        result = result.replace(/\\_\\_(.+?)\\_\\_/g, '*$1*');

        // Italic: *text* or _text_
        result = result.replace(/(?<!\\\*)\\\*([^*]+)\\\*(?!\\\*)/g, '_$1_');

        // Strikethrough: ~~text~~
        result = result.replace(/\\~\\~(.+?)\\~\\~/g, '~$1~');

        // Headers: # Header -> *Header*
        result = result.replace(/^\\#{1,6}\s+(.+)$/gm, '*$1*');

        // Links: [text](url) -> text (url)
        result = result.replace(/\\\[(.+?)\\\]\\\((.+?)\\\)/g, '$1 ($2)');

        // Bullet lists: - item or * item
        result = result.replace(/^\\-\s+/gm, '• ');
        result = result.replace(/^\\\*\s+/gm, '• ');

        // Numbered lists: 1. item
        result = result.replace(/^(\d+)\\\.\s+/gm, '$1\\. ');

        // Restore inline code
        inlineCodes.forEach((code, index) => {
            result = result.replace(`__INLINECODE_${index}__`, `\`${code}\``);
        });

        // Restore code blocks
        codeBlocks.forEach(({ lang, code }, index) => {
            const formattedCode = `\`\`\`${lang}\n${code}\n\`\`\``;
            result = result.replace(`__CODEBLOCK_${index}__`, formattedCode);
        });

        return result.trim();
    }

    /**
     * Convert to simple HTML format (for parse_mode: 'HTML')
     * More reliable than MarkdownV2
     */
    toHTML(text) {
        if (!text) return '';

        let result = text;

        // Escape HTML entities
        result = result
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');

        // Code blocks: ```lang\ncode``` -> <pre><code class="language-lang">code</code></pre>
        result = result.replace(/```(\w*)\n?([\s\S]*?)```/g, (match, lang, code) => {
            return `<pre><code class="language-${lang || 'text'}">${code.trim()}</code></pre>`;
        });

        // Inline code: `code` -> <code>code</code>
        result = result.replace(/`([^`]+)`/g, '<code>$1</code>');

        // Bold: **text** or __text__
        result = result.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
        result = result.replace(/__(.+?)__/g, '<b>$1</b>');

        // Italic: *text* or _text_
        result = result.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<i>$1</i>');
        result = result.replace(/(?<!_)_([^_]+)_(?!_)/g, '<i>$1</i>');

        // Strikethrough: ~~text~~
        result = result.replace(/~~(.+?)~~/g, '<s>$1</s>');

        // Links: [text](url)
        result = result.replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2">$1</a>');

        // Headers: # Header -> <b>Header</b>
        result = result.replace(/^#{1,6}\s+(.+)$/gm, '<b>$1</b>');

        // Bullet lists
        result = result.replace(/^[-*]\s+/gm, '• ');

        return result.trim();
    }

    /**
     * Simple plain text formatting (most reliable)
     * Use when HTML/Markdown fails
     */
    toPlain(text) {
        if (!text) return '';

        let result = text;

        // Remove markdown formatting
        result = result.replace(/```\w*\n?([\s\S]*?)```/g, '$1');
        result = result.replace(/`([^`]+)`/g, '$1');
        result = result.replace(/\*\*(.+?)\*\*/g, '$1');
        result = result.replace(/__(.+?)__/g, '$1');
        result = result.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '$1');
        result = result.replace(/(?<!_)_([^_]+)_(?!_)/g, '$1');
        result = result.replace(/~~(.+?)~~/g, '$1');
        result = result.replace(/\[(.+?)\]\((.+?)\)/g, '$1 ($2)');
        result = result.replace(/^#{1,6}\s+/gm, '');
        result = result.replace(/^[-*]\s+/gm, '• ');

        return result.trim();
    }

    /**
     * Split long message into chunks
     * @param {string} text 
     * @param {number} maxLength 
     */
    splitMessage(text, maxLength = this.MAX_LENGTH) {
        if (text.length <= maxLength) return [text];

        const chunks = [];
        let remaining = text;

        while (remaining.length > 0) {
            if (remaining.length <= maxLength) {
                chunks.push(remaining);
                break;
            }

            // Find best split point
            let splitPoint = remaining.lastIndexOf('\n\n', maxLength);
            if (splitPoint < maxLength / 2) {
                splitPoint = remaining.lastIndexOf('\n', maxLength);
            }
            if (splitPoint < maxLength / 2) {
                splitPoint = remaining.lastIndexOf(' ', maxLength);
            }
            if (splitPoint < maxLength / 2) {
                splitPoint = maxLength;
            }

            chunks.push(remaining.substring(0, splitPoint));
            remaining = remaining.substring(splitPoint).trim();
        }

        return chunks;
    }
}

module.exports = new MarkdownFormatter();
