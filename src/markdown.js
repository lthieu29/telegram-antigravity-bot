/**
 * Markdown Module - Convert AI markdown to Telegram format
 * Telegram supports: bold, italic, code, pre, links
 * Tables are converted to formatted text (Telegram doesn't support tables)
 */

class MarkdownFormatter {
    constructor() {
        // Telegram max message length
        this.MAX_LENGTH = 4000;
    }

    /**
     * Convert Markdown table to formatted text
     * @param {string} tableText - Markdown table string
     * @returns {string} - Formatted text representation
     */
    convertTable(tableText) {
        const lines = tableText.trim().split('\n').filter(line => line.trim());
        if (lines.length < 2) return tableText;

        // Parse table rows
        const rows = lines
            .filter(line => !line.match(/^\|[\s\-:]+\|$/)) // Skip separator line (|---|---|)
            .map(line => {
                return line
                    .split('|')
                    .map(cell => cell.trim())
                    .filter(cell => cell !== '');
            })
            .filter(row => row.length > 0);

        if (rows.length === 0) return tableText;

        const headers = rows[0];
        const dataRows = rows.slice(1);

        // Format as key-value pairs for each row
        let result = '';
        
        if (dataRows.length === 0) {
            // Only headers, format as list
            return headers.map(h => `• ${h}`).join('\n');
        }

        // Check if it's a comparison table (2-3 columns with header as category)
        if (headers.length >= 2 && headers.length <= 4) {
            // Format: Header row as column titles, then each data row
            const colWidth = headers.map((h, i) => {
                const maxDataWidth = Math.max(...dataRows.map(r => (r[i] || '').length));
                return Math.max(h.length, maxDataWidth);
            });

            // Build formatted table using monospace-friendly format
            result = `┌${'─'.repeat(colWidth.reduce((a, b) => a + b + 3, 1))}┐\n`;
            
            // Headers
            result += '│ ' + headers.map((h, i) => h.padEnd(colWidth[i])).join(' │ ') + ' │\n';
            result += `├${'─'.repeat(colWidth.reduce((a, b) => a + b + 3, 1))}┤\n`;
            
            // Data rows
            for (const row of dataRows) {
                const cells = headers.map((_, i) => (row[i] || '').padEnd(colWidth[i]));
                result += '│ ' + cells.join(' │ ') + ' │\n';
            }
            
            result += `└${'─'.repeat(colWidth.reduce((a, b) => a + b + 3, 1))}┘`;
        } else {
            // Fallback: Format each row as a block
            for (let i = 0; i < dataRows.length; i++) {
                const row = dataRows[i];
                result += `━━━ ${i + 1} ━━━\n`;
                for (let j = 0; j < headers.length; j++) {
                    result += `<b>${headers[j]}:</b> ${row[j] || '-'}\n`;
                }
                result += '\n';
            }
        }

        return result.trim();
    }

    /**
     * Convert Markdown table to card-style format (better for mobile)
     * Each row becomes a "card" with key-value pairs
     */
    convertTableToCards(tableText) {
        const lines = tableText.trim().split('\n').filter(line => line.trim());
        if (lines.length < 2) return tableText;

        // Parse table rows - skip separator lines (|---|---|)
        const rows = lines
            .filter(line => !line.match(/^\|[\s\-:|]+\|$/)) // Skip separator line
            .filter(line => !line.match(/^[\s\-:|]+$/)) // Skip pure separator
            .map(line => {
                return line
                    .split('|')
                    .map(cell => cell.trim())
                    .filter(cell => cell !== '' && !cell.match(/^[\-:]+$/));
            })
            .filter(row => row.length > 0);

        if (rows.length < 2) return tableText;

        const headers = rows[0];
        const dataRows = rows.slice(1);

        // Special case: Comparison table (first column is criteria)
        // Format: Criteria as header, then values for each option
        if (headers.length >= 2 && dataRows.length > 2) {
            let result = '';
            const options = headers.slice(1);
            
            // Title
            result += `📊 <b>So sánh: ${options.join(' vs ')}</b>\n\n`;
            
            for (const row of dataRows) {
                const criteriaName = row[0] || '';
                if (!criteriaName || criteriaName.match(/^[\-:]+$/)) continue;
                
                result += `<b>▸ ${criteriaName}</b>\n`;
                
                for (let i = 1; i < headers.length; i++) {
                    const optionName = headers[i];
                    const value = row[i] || '-';
                    if (value.match(/^[\-:]+$/)) continue;
                    result += `  • <i>${optionName}:</i> ${value}\n`;
                }
                result += '\n';
            }
            
            return result.trim();
        }

        // Default: Each row as a card
        let result = '';
        for (let i = 0; i < dataRows.length; i++) {
            const row = dataRows[i];
            result += `📌 <b>#${i + 1}</b>\n`;
            for (let j = 0; j < headers.length; j++) {
                result += `• <b>${headers[j]}:</b> ${row[j] || '-'}\n`;
            }
            result += '\n';
        }

        return result.trim();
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

        // Detect and convert Markdown tables FIRST (before escaping HTML)
        // Table pattern: lines starting with | and containing |
        const tableRegex = /(\|[^\n]+\|\n?)+/g;
        const convertedTables = [];
        
        result = result.replace(tableRegex, (match) => {
            // Check if it's actually a table (has separator line with dashes)
            if (match.includes('|---') || match.includes('| ---') || match.includes('|:--')) {
                const converted = this.convertTableToCards(match);
                const placeholder = `__TABLE_${convertedTables.length}__`;
                convertedTables.push(converted);
                return placeholder + '\n\n';
            }
            return match;
        });

        // Escape HTML entities (but not in converted tables)
        result = result
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');

        // Restore converted tables (they already have HTML tags)
        convertedTables.forEach((table, index) => {
            result = result.replace(`__TABLE_${index}__`, table);
        });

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
