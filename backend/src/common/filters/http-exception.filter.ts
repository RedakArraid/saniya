import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';

const DEFAULT_FRENCH_MESSAGES: Record<number, string> = {
  400: 'Requête invalide.',
  401: 'Authentification requise.',
  403: 'Accès refusé.',
  404: 'Ressource introuvable.',
  409: 'Conflit avec une ressource existante.',
  429: 'Trop de requêtes, veuillez réessayer plus tard.',
  500: 'Une erreur interne est survenue.',
  501: 'Fonctionnalité non disponible.',
};

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = DEFAULT_FRENCH_MESSAGES[500];
    let errors: Record<string, string[]> | undefined;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const res = exception.getResponse();

      if (typeof res === 'string') {
        message = this.translateMessage(res, statusCode);
      } else if (typeof res === 'object' && res !== null) {
        const obj = res as Record<string, any>;
        if (obj.errors && typeof obj.errors === 'object') {
          errors = obj.errors;
        }
        if (Array.isArray(obj.message)) {
          message = 'Données invalides.';
          errors = errors ?? { _form: obj.message.map(String) };
        } else if (typeof obj.message === 'string') {
          message = this.translateMessage(obj.message, statusCode);
        } else {
          message = DEFAULT_FRENCH_MESSAGES[statusCode] || message;
        }
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        statusCode = HttpStatus.CONFLICT;
        message = 'Une ressource avec cette valeur existe déjà.';
      } else if (exception.code === 'P2025') {
        statusCode = HttpStatus.NOT_FOUND;
        message = 'Ressource introuvable.';
      } else {
        this.logger.error(`Prisma error ${exception.code}: ${exception.message}`);
      }
    } else {
      this.logger.error(
        'Unhandled exception',
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const body: {
      statusCode: number;
      message: string;
      errors?: Record<string, string[]>;
    } = {
      statusCode,
      message,
    };
    if (errors && Object.keys(errors).length > 0) {
      body.errors = errors;
    }

    response.status(statusCode).json(body);
  }

  private translateMessage(msg: string, statusCode: number): string {
    if (msg === 'Unauthorized') return 'Authentification requise.';
    if (msg === 'Forbidden' || msg === 'Forbidden resource')
      return 'Accès refusé.';
    if (msg === 'Not Found') return 'Ressource introuvable.';
    if (msg.startsWith('ThrottlerException')) {
      return DEFAULT_FRENCH_MESSAGES[429];
    }
    return msg || DEFAULT_FRENCH_MESSAGES[statusCode] || 'Erreur.';
  }
}
