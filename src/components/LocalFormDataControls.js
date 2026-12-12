import React, { useId, useState } from 'react';
import { ChevronDown, SlidersHorizontal, TriangleAlert } from 'lucide-react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Popover,
  Divider,
  Select,
  Stack,
  Switch,
  Typography,
} from '@mui/material';
import { useLanguage } from '../contexts/LanguageContext';

export default function LocalFormDataControls({
  policy,
  onPolicyChange,
  onClear,
  pendingCount,
  busy,
  storageError,
}) {
  const { t } = useLanguage();
  const [anchor, setAnchor] = useState(null);
  const settingsId = useId();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearError, setClearError] = useState(false);
  const clear = async () => {
    setClearing(true);
    setClearError(false);
    try {
      await onClear();
      setConfirmOpen(false);
    } catch {
      setClearError(true);
    } finally {
      setClearing(false);
    }
  };
  return (
    <Box sx={{ display: 'flex', justifyContent: 'flex-end', flexShrink: 0 }}>
      <Button
        size="small"
        color="inherit"
        aria-haspopup="dialog"
        aria-expanded={Boolean(anchor)}
        aria-controls={anchor ? settingsId : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
        startIcon={
          storageError ? (
            <TriangleAlert size={15} />
          ) : (
            <SlidersHorizontal size={15} />
          )
        }
        endIcon={<ChevronDown size={13} />}
        sx={{
          minHeight: 32,
          px: 1,
          py: 0.5,
          borderRadius: 2,
          fontSize: '0.75rem',
          fontWeight: 500,
          textTransform: 'none',
          color: storageError ? 'warning.main' : 'text.secondary',
          opacity: anchor || storageError ? 1 : 0.7,
          '&:hover': { opacity: 1, bgcolor: 'action.hover' },
        }}
      >
        {t('localDataSettings')}
        {policy.shared && (
          <Box
            component="span"
            aria-label={t('sharedComputer')}
            sx={{
              ml: 0.75,
              width: 5,
              height: 5,
              borderRadius: '50%',
              bgcolor: 'primary.main',
            }}
          />
        )}
      </Button>
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            id: settingsId,
            role: 'dialog',
            'aria-label': t('localDataTitle'),
            sx: {
              width: 360,
              maxWidth: 'calc(100vw - 32px)',
              mt: 0.75,
              p: 2.5,
              borderRadius: 3,
              border: 1,
              borderColor: 'divider',
            },
          },
        }}
      >
        <Typography variant="body2" fontWeight={650} sx={{ mb: 1.5 }}>
          {t('localDataTitle')}
        </Typography>
        <Stack gap={2}>
          <FormControlLabel
            sx={{
              m: 0,
              '& .MuiFormControlLabel-label': { fontSize: '0.8125rem' },
            }}
            control={
              <Switch
                size="small"
                checked={policy.shared}
                disabled={busy || clearing}
                onChange={(event) =>
                  onPolicyChange({ ...policy, shared: event.target.checked })
                }
              />
            }
            label={t('sharedComputer')}
          />
          <FormControl
            size="small"
            fullWidth
            disabled={policy.shared || busy || clearing}
          >
            <InputLabel id={`${settingsId}-retention`}>
              {t('draftRetention')}
            </InputLabel>
            <Select
              labelId={`${settingsId}-retention`}
              label={t('draftRetention')}
              value={policy.hours}
              onChange={(event) =>
                onPolicyChange({ ...policy, hours: Number(event.target.value) })
              }
            >
              <MenuItem value={1}>{t('draftHour')}</MenuItem>
              <MenuItem value={24}>{t('draftDay')}</MenuItem>
              <MenuItem value={168}>{t('draftWeek')}</MenuItem>
            </Select>
          </FormControl>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ lineHeight: 1.65 }}
          >
            {t(policy.shared ? 'sharedComputerHelp' : 'localDataScope')}
          </Typography>
          {storageError && (
            <Alert severity="warning">{t('localDataError')}</Alert>
          )}
          <Divider />
          <Button
            color="error"
            size="small"
            disabled={busy || clearing}
            sx={{
              alignSelf: 'flex-start',
              textTransform: 'none',
              fontSize: '0.75rem',
            }}
            onClick={() => {
              setAnchor(null);
              setClearError(false);
              setConfirmOpen(true);
            }}
          >
            {t('clearLocalData')}
          </Button>
        </Stack>
      </Popover>
      <Dialog
        open={confirmOpen}
        onClose={() => {
          if (!clearing) setConfirmOpen(false);
        }}
        aria-labelledby="clear-local-title"
      >
        <DialogTitle id="clear-local-title">{t('clearLocalData')}</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {t('clearLocalConfirm', { count: pendingCount })}
          </DialogContentText>
          {clearError && (
            <Alert severity="error" sx={{ mt: 1 }}>
              {t('localDataError')}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button disabled={clearing} onClick={() => setConfirmOpen(false)}>
            {t('localDataCancel')}
          </Button>
          <Button color="error" disabled={busy || clearing} onClick={clear}>
            {t('localDataConfirm')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
