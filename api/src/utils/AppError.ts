export class AppError extends Error {
    statusCode: number;

    constructor(message: string, code: number) {
        super(message);
        this.statusCode = code;
    }
}

// here we are defining the error format. 
// so this is an error class we are defining