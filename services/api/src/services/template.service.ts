import mongoose from 'mongoose';
import { STARTER_WISH_TEMPLATES } from '@birthdaywisher/constants';
import { renderWishTemplate } from '@birthdaywisher/utils';
import type { WishTemplateDTO } from '@birthdaywisher/shared-types';
import { ContactModel } from '../models/Contact.model.js';
import { UserModel } from '../models/User.model.js';
import { WishTemplateModel } from '../models/WishTemplate.model.js';
import { AppError } from '../utils/errors.js';

export async function listWishTemplates(userId: string): Promise<WishTemplateDTO[]> {
  const totalEver = await WishTemplateModel.countDocuments({ userId });
  if (totalEver === 0) {
    await WishTemplateModel.insertMany(
      STARTER_WISH_TEMPLATES.map((tpl, idx) => ({
        userId,
        name: tpl.name,
        content: tpl.content,
        isDefault: idx === 0,
      }))
    );
  }

  const docs = await WishTemplateModel.find({ userId, deletedAt: null }).sort({
    isDefault: -1,
    createdAt: 1,
  });
  return docs.map((d) => d.toDTO());
}

export async function createWishTemplate(
  userId: string,
  input: { name: string; content: string; isDefault?: boolean }
): Promise<WishTemplateDTO> {
  if (input.isDefault) {
    await WishTemplateModel.updateMany(
      { userId, deletedAt: null, isDefault: true },
      { $set: { isDefault: false } }
    );
  }

  const doc = await WishTemplateModel.create({
    userId,
    name: input.name,
    content: input.content,
    isDefault: Boolean(input.isDefault),
  });

  return doc.toDTO();
}

export async function updateWishTemplate(
  userId: string,
  templateId: string,
  input: { name?: string; content?: string; isDefault?: boolean }
): Promise<WishTemplateDTO> {
  if (!mongoose.isValidObjectId(templateId)) {
    throw new AppError(404, 'TEMPLATE_NOT_FOUND', 'Wish template not found');
  }

  const existing = await WishTemplateModel.findOne({
    _id: templateId,
    userId,
    deletedAt: null,
  });
  if (!existing) {
    throw new AppError(404, 'TEMPLATE_NOT_FOUND', 'Wish template not found');
  }

  if (input.isDefault) {
    await WishTemplateModel.updateMany(
      { userId, deletedAt: null, isDefault: true, _id: { $ne: existing._id } },
      { $set: { isDefault: false } }
    );
  }

  if (input.name !== undefined) existing.name = input.name;
  if (input.content !== undefined) existing.content = input.content;
  if (input.isDefault !== undefined) existing.isDefault = input.isDefault;

  await existing.save();
  return existing.toDTO();
}

export async function deleteWishTemplate(userId: string, templateId: string): Promise<void> {
  if (!mongoose.isValidObjectId(templateId)) {
    throw new AppError(404, 'TEMPLATE_NOT_FOUND', 'Wish template not found');
  }

  const res = await WishTemplateModel.updateOne(
    { _id: templateId, userId, deletedAt: null },
    { $set: { deletedAt: new Date(), isDefault: false } }
  );
  if (res.matchedCount === 0) {
    throw new AppError(404, 'TEMPLATE_NOT_FOUND', 'Wish template not found');
  }
}

export async function previewWishTemplate(
  userId: string,
  input: {
    content: string;
    contactId?: string;
    sample?: {
      fullName?: string;
      firstName?: string;
      birthYear?: number | null;
      relationship?: string;
    };
  }
): Promise<{ renderedMessage: string }> {
  const user = await UserModel.findById(userId).select('name');
  const senderName = user?.name ?? 'Friend';

  if (input.contactId) {
    if (!mongoose.isValidObjectId(input.contactId)) {
      throw new AppError(404, 'CONTACT_NOT_FOUND', 'Contact not found');
    }
    const contact = await ContactModel.findOne({
      _id: input.contactId,
      userId,
      deletedAt: null,
    });
    if (!contact) {
      throw new AppError(404, 'CONTACT_NOT_FOUND', 'Contact not found');
    }

    return {
      renderedMessage: renderWishTemplate(input.content, {
        fullName: contact.fullName,
        firstName: contact.firstName,
        birthYear: contact.birthYear,
        relationship: contact.relationship,
        senderName,
      }),
    };
  }

  return {
    renderedMessage: renderWishTemplate(input.content, {
      fullName: input.sample?.fullName || 'Aarav Sharma',
      firstName: input.sample?.firstName,
      birthYear: input.sample?.birthYear === undefined ? 1996 : input.sample.birthYear,
      relationship: input.sample?.relationship || 'Friend',
      senderName,
    }),
  };
}
