
"use strict";

/**
 * ORESPAWN REBORN
 * RUBY GENERATOR - JSONC READER v1.1
 *
 * Lee JSON y JSONC sin modificar los archivos originales.
 * Compatible con UTF-8 con y sin BOM.
 * Detecta errores e informa de su ubicación.
 */

const fs = require("node:fs");

const {
    parse,
    printParseErrorCode
} = require("jsonc-parser");

function removeBom(source) {
    return source.charCodeAt(0) === 0xFEFF
        ? source.slice(1)
        : source;
}

function parseJsonc(source, sourceName = "<entrada>") {
    if (typeof source !== "string") {
        throw new TypeError(
            "La entrada JSONC debe ser texto."
        );
    }

    // Elimina el BOM UTF-8 convertido a carácter Unicode.
    const normalizedSource = removeBom(source);

    const errors = [];

    const data = parse(normalizedSource, errors, {
        allowTrailingComma: true,
        disallowComments: false
    });

    if (errors.length > 0) {
        const details = errors.map(error => {
            const before = normalizedSource.slice(
                0,
                error.offset
            );

            const line = before.split(/\r\n|\r|\n/).length;

            const column = error.offset -
                Math.max(
                    before.lastIndexOf("\n"),
                    before.lastIndexOf("\r")
                );

            return [
                printParseErrorCode(error.error),
                `línea ${line}`,
                `columna ${column}`
            ].join(", ");
        });

        throw new SyntaxError(
            `JSONC inválido en ${sourceName}:\n` +
            details.join("\n")
        );
    }

    if (data === undefined) {
        throw new SyntaxError(
            `El documento JSONC está vacío: ${sourceName}`
        );
    }

    return data;
}

function readJsonc(filePath) {
    const source = fs.readFileSync(filePath, "utf8");

    return parseJsonc(source, filePath);
}

module.exports = {
    parseJsonc,
    readJsonc,
    removeBom
};
