import { useState } from 'react';
import { Box, Flex, Typography } from '@strapi/design-system';
import { fileTypeLabel, toAbsoluteFileUrl } from '../utils/fileUrl';
import type { Ref } from '../utils/refDiff';

type MediaRef = Extract<Ref, { $type: 'media' }>;

const SIZE = '4rem';

/**
 * Small square preview of a media file: the image thumbnail, or the file type for other files and
 * for images that fail to load (private buckets, deleted files…).
 */
export const MediaPreview = ({ media, faded }: { media: MediaRef; faded?: boolean }) => {
  const [failed, setFailed] = useState(false);
  const src = toAbsoluteFileUrl(media.thumbnailUrl);

  return (
    <Box
      width={SIZE}
      height={SIZE}
      hasRadius
      background="neutral150"
      overflow="hidden"
      shrink={0}
      style={{ opacity: faded ? 0.5 : 1 }}
    >
      {src && !failed ? (
        <img
          src={src}
          // The file name is written next to the preview.
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      ) : (
        <Flex width="100%" height="100%" justifyContent="center" alignItems="center">
          <Typography variant="pi" fontWeight="bold" textColor="neutral600">
            {fileTypeLabel(media.name, media.mime)}
          </Typography>
        </Flex>
      )}
    </Box>
  );
};
