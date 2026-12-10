import {CanActivate, createParamDecorator, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException} from '@nestjs/common';
import {createRemoteJWKSet,jwtVerify} from 'jose';
import {required} from './infra';
@Injectable()
export class OperadorGuard implements CanActivate {
  private issuer=required('OIDC_ISSUER');
  private keys=createRemoteJWKSet(new URL(process.env.OIDC_JWKS_URL || this.issuer+'/protocol/openid-connect/certs'));
  async canActivate(ctx:ExecutionContext) {
    const req=ctx.switchToHttp().getRequest();
    const match=/^Bearer ([^ ]+)$/.exec(req.headers.authorization || '');
    if (!match) throw new UnauthorizedException('Se requiere un token de taquilla.');
    let claims;
    try { claims=(await jwtVerify(match[1],this.keys,{issuer:this.issuer,audience:required('OIDC_AUDIENCE'),algorithms:['RS256']})).payload; }
    catch { throw new UnauthorizedException('Token inv�lido o vencido.'); }
    const roles=(claims.realm_access as {roles?:string[]}|undefined)?.roles ?? [];
    if (!claims.sub || !roles.includes('taquilla')) throw new ForbiddenException('Se requiere el rol taquilla.');
    req.operador=claims.sub;
    return true;
  }
}
export const Operador=createParamDecorator((_data:unknown,ctx:ExecutionContext):string=>ctx.switchToHttp().getRequest().operador);
