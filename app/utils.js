const cheerio = require("cheerio");
const axios = require("axios");

async function fetchPage(url) {
    try {
        const response = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            },
            timeout: 10000
        });
        return response.data;
    } catch (error) {
        console.error(`Ошибка при загрузке страницы ${url}:`, error.message);
        return null;
    }
}

async function parseProductPage(productUrl) {
    const html = await fetchPage(productUrl);

    if (!html) {
        console.log('Не удалось загрузить страницу товара');
        return null;
    }

    const $ = cheerio.load(html);
    const productData = {
        name: '',
        price_discount: '',
        price_regular: '',
        article: '',
        manufacturer: '',
        availability: '',
        url: productUrl
    };

    try {
        productData.name = $('h1').first().text().trim();
        productData.name = cleanText(productData.name);

        let currentPrice = $('.price_value').first().text().trim()

        let oldPrice = $('.discount').first().text().trim()
        if (!oldPrice) {
            const allPrices = $('.price_value');
            if (allPrices.length > 1) {
                oldPrice = allPrices.eq(1).text().trim();
            }
        }

        productData.price_discount = cleanPrice(currentPrice);
        productData.price_regular = cleanPrice(oldPrice);

        productData.article = $('.properties__value:first').first().text().trim()
        productData.article = cleanText(productData.article);

        productData.manufacturer = $('td:contains("Производитель") + td').first().text().trim()
        productData.manufacturer = cleanText(productData.manufacturer);
        productData.availability = parseAvailability($);
        return productData;

    } catch (error) {
        console.error(`Ошибка при парсинге страницы товара ${productUrl}:`, error.message);
        return null;
    }
}

function cleanText(text) {
    if (!text) return '';
    return text
        .replace(/\s+/g, ' ')
        .replace(/\n/g, ' ')
        .replace(/\t/g, ' ')
        .replace(/\r/g, ' ')
        .trim();
}

function createSearchURL(query, page = 1) {
    const encodedQuery = encodeURIComponent(query);

    if (page === 1) {
        return `https://magbo.ru/catalog/?q=${encodedQuery}&s=Найти`;
    } else {
        return `https://magbo.ru/catalog/?q=${encodedQuery}&s=Найти&PAGEN_2=${page}`;
    }
}

function parseAvailability($) {
    const stockBlock = $('.item-stock, .stock, .availability, .quantity_block_wrapper').first();
    if (stockBlock.length > 0) {
        const stockText = stockBlock.text().toLowerCase();
        if (stockText.includes('в наличии')) {
            return 'В наличии';
        } else {
            return 'Нет в наличии';
        }
    }
}

function cleanPrice(priceText) {
    if (!priceText) return '';
    const cleanedText = cleanText(priceText);
    const clean = cleanedText.replace(/\D/g, '').trim();
    return clean ? parseInt(clean, 10).toString() : '';
}

function getTotalPages($) {
    let maxPage = 1;
    $('.module-pagination a.dark_link').each((index, element) => {
        const href = $(element).attr('href');
        const pageText = $(element).text().trim();
        const pageNumber = parseInt(pageText);
        if (!isNaN(pageNumber) && pageNumber > maxPage) {
            maxPage = pageNumber;
        }

        if (href) {
            const pageMatch = href.match(/PAGEN_2=(\d+)/);
            if (pageMatch && pageMatch[1]) {
                const urlPage = parseInt(pageMatch[1]);
                if (!isNaN(urlPage) && urlPage > maxPage) {
                    maxPage = urlPage;
                }
            }
        }
    });

    const currentPageText = $('.module-pagination span.cur').text().trim();
    const currentPage = parseInt(currentPageText);
    if (!isNaN(currentPage) && currentPage > maxPage) {
        maxPage = currentPage;
    }

    if (maxPage === 1 && $('.module-pagination a.dark_link').length > 0) {
        const lastLink = $('.module-pagination a.dark_link').last();
        const lastPageText = lastLink.text().trim();
        const lastPage = parseInt(lastPageText);
        if (!isNaN(lastPage)) {
            maxPage = lastPage;
        }
    }

    console.log(`Определено страниц: ${maxPage}`);
    return maxPage;
}

module.exports = { createSearchURL, parseProductPage, fetchPage, getTotalPages };