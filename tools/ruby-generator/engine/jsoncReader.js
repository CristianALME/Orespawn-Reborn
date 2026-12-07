"use strict";

/**
 * ORESPAWN REBORN
 * RUBY GENERATOR - JSONC READER v1.0
 *
 * Lee JSON y JSONC sin modificar los archivos originales.
 * Detecta errores e informa de su ubicación.
 */

const fs = require("fs");
const {
    parse,
    printParseErrorCode
} = require("jsonc-parser");

function parseJsonc(source, sourceName = "<entrada>") {
    if (typeof source !== "string") {
        throw new TypeError("La entrada JSONC debe ser texto.");
    }

    const errors = [];

    const data = parse(source, errors, {
        allowTrailingComma: true,
        disallowComments: false
    });

    if (errors.length > 0) {
        const details = errors.map(error => {
            const before = source.slice(0, error.offset);
            const line = before.split(/\r\n|\r|\n/).length;
            const column = error.offset -
                Math.max(
                    before.lastIndexOf("\n"),
                    before.lastIndexOf("\r")
                );

            return [
                `${printParseErrorCode(error.error)}`,
                `línea ${line}`,
                `columna ${column}`
            ].join(", ");
        });

        throw new SyntaxError(
            `JSONC inválido en ${sourceName}:\n` +
            details.join("\n")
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
    readJsonc
};