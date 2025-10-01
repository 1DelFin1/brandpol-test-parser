const MagboParser = require('./parser')
const fs = require('fs');

async function main() {
    const parser = new MagboParser();

    if (fs.existsSync('app/test-data.txt')) {
        const data = fs.readFileSync('app/test-data.txt', 'utf-8')
        const searchQueries = data.toString().split('\n')
        try {
            await parser.parseQueries(searchQueries);
            console.log(`\nПарсинг по запросам завершен успешно`);
        } catch (error) {
            console.error('Ошибка:', error);
        }
    }

    if (fs.existsSync('app/specific-links.txt')) {
        const linksData = fs.readFileSync('app/specific-links.txt', 'utf-8')
        const specificLinks = linksData.toString().split('\n')
            .map(link => link.trim())
            .filter(link => link && link.startsWith('http'));

        if (specificLinks.length > 0) {
            try {
                await parser.parseLinksProducts(specificLinks);
                console.log(`\nПарсинг ссылок завершен успешно`);
            } catch (error) {
                console.error('Ошибка:', error);
            }
        }
    }
}

main().catch(console.error);