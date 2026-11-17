import { Body, Controller, Delete, Param, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { UserRole } from '@qrest/shared';
import { Roles } from '../auth/decorators';
import { roomJson } from './admin-json';
import { RoomsService } from './rooms.service';

/** Room routes of AdminModule (components.md, section 2). Admins only (US-ADMIN-05). */
@Roles(UserRole.ADMIN)
@Controller('admin/rooms')
export class RoomsController {
  constructor(private readonly rooms: RoomsService) {}

  /** Body `{ roomNumber: "201" }` (decision of Güney). 201 new, 200 reactivated, 409 already active. */
  @Post()
  async create(@Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    const { room, created } = await this.rooms.create(body);
    res.status(created ? 201 : 200);
    return roomJson(room);
  }

  /** "Remove" deactivates (D-ADMIN-1). */
  @Delete(':number')
  async deactivate(@Param('number') roomNumber: string) {
    return roomJson(await this.rooms.deactivate(roomNumber));
  }
}
