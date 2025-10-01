const cheerio = require('cheerio');
const { createObjectCsvWriter } = require('csv-writer');
const path = require('path');
const fs = require('fs');
const { createSearchURL, parseProductPage, fetchPage, getTotalPages } = require('./utils');


class MagboParser {
    constructor() {
        this.baseURL = 'https://magbo.ru';
        this.csvWriter = null;
        this.outputDir = 'results';
    }

    initCSVWriter() {
        if (!fs.existsSync(this.outputDir)) {
            fs.mkdirSync(this.outputDir);
        }

        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const filename = path.join(this.outputDir, `magbo_products_${timestamp}.csv`);

        this.csvWriter = createObjectCsvWriter({
            path: filename,
            header: [
                { id: 'name', title: 'Название товара' },
                { id: 'price_discount', title: 'Цена со скидкой' },
                { id: 'price_regular', title: 'Цена без скидки' },
                { id: 'article', title: 'Артикул' },
                { id: 'manufacturer', title: 'Производитель' },
                { id: 'availability', title: 'Наличие товара' },
                { id: 'url', title: 'Ссылка на товар' }
            ],
            encoding: 'utf8',
            fieldDelimiter: ';',
            alwaysQuote: false
        });
        return filename;
    }

    async parseSearchPage(query) {
        const productLinks = new Set();
        let currentPage = 1;
        let totalPages = 1;
        let hasMorePages = true;

        while (hasMorePages) {
            const searchURL = createSearchURL(query, currentPage);
            const html = await fetchPage(searchURL);
            if (!html) {
                console.log('Не удалось загрузить страницу поиска');
                break;
            }
            const $ = cheerio.load(html);
            if (currentPage === 1) {
                totalPages = getTotalPages($);
                if (totalPages === 1 && $('.module-pagination').length === 0) {
                    hasMorePages = false;
                }
            }
            const linksOnPage = await this.parseProductLinks($);
            linksOnPage.forEach(link => productLinks.add(link));

            const nextPageExists = $('.module-pagination a.dark_link').filter((i, element) => {
                const href = $(element).attr('href');
                return href && href.includes(`PAGEN_2=${currentPage + 1}`);
            }).length > 0;

            if (currentPage >= totalPages || !nextPageExists) {
                hasMorePages = false;
            } else {
                currentPage++;
            }
        }

        const filteredLinks = Array.from(productLinks);
        console.log(`Всего товаров: ${filteredLinks.length}\n`);
        return filteredLinks;
    }

    async parseProductLinks($) {
        const links = [];

        $('.item[data-id]').each((index, element) => {
            const $item = $(element);
            const productLink = $item.find('a.thumb[href*="/detail/"]');

            if (productLink.length) {
                let href = productLink.attr('href');

                if (href && !href.startsWith('http')) {
                    href = this.baseURL + href;
                }

                if (href) {
                    links.push(href);
                }
            }
        });

        return links;
    }

    async parseLinksProducts(links = []) {
        if (!this.csvWriter) {
            this.initCSVWriter();
        }

        const allProducts = [];
        let batchProducts = [];
        let successCount = 0;
        let errorCount = 0;

        console.log(`Всего ссылок: ${links.length}`);

        for (let i = 0; i < links.length; i++) {
            const link = links[i];

            try {
                const productData = await parseProductPage(link);
                if (productData) {
                    allProducts.push(productData);
                    batchProducts.push(productData);
                    successCount++;

                    if (batchProducts.length >= 5) {
                        await this.writeToCSV(batchProducts);
                        batchProducts = [];
                    }
                }
            } catch (error) {
                errorCount++;
                console.error(`Ошибка при обработке ${link}:`, error.message);
            }
        }

        if (batchProducts.length > 0) {
            await this.writeToCSV(batchProducts);
        }

        return allProducts;
    }

    async writeToCSV(products) {
        if (!this.csvWriter || products.length === 0) return;

        try {
            await this.csvWriter.writeRecords(products);
        } catch (error) {
            console.log('Ошибка записи в CSV:', error.message);
        }
    }

    async parseQueries(queries = []) {
        this.initCSVWriter();
        const allProducts = [];
        let batchProducts = [];

        if (queries && queries.length > 0) {
            for (const query of queries) {
                console.log(`Запрос: ${query}`)
                const productLinks = await this.parseSearchPage(query);

                let parsedCount = 0;
                for (const link of productLinks) {
                    const productData = await parseProductPage(link, query);
                    if (productData) {
                        allProducts.push(productData);
                        batchProducts.push(productData);
                        parsedCount++;

                        if (batchProducts.length >= 5) {
                            await this.writeToCSV(batchProducts);
                            batchProducts = [];
                        }
                    }
                }
                console.log(`Успешно распарсено товаров: ${parsedCount}\n`);
            }
        }

        if (batchProducts.length > 0) {
            await this.writeToCSV(batchProducts);
        }
        console.log(`Парсинг завершен. Всего собрано товаров: ${allProducts.length}`);
    }
}

module.exports = MagboParser