import { UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { HttpExceptionFilter } from './http-exception.filter';

describe('HttpExceptionFilter', () => {
  const filter = new HttpExceptionFilter();

  function createHost() {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ status }),
      }),
    } as any;
    return { host, status, json };
  }

  it('translates Unauthorized to French', () => {
    const { host, status, json } = createHost();
    filter.catch(new UnauthorizedException('Unauthorized'), host);
    expect(status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith({
      statusCode: 401,
      message: 'Authentification requise.',
    });
  });

  it('maps Prisma P2002 to 409 Conflict', () => {
    const { host, status, json } = createHost();
    const err = new Prisma.PrismaClientKnownRequestError('Unique constraint', {
      code: 'P2002',
      clientVersion: '6.5.0',
    });
    filter.catch(err, host);
    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith({
      statusCode: 409,
      message: 'Une ressource avec cette valeur existe déjà.',
    });
  });
});
