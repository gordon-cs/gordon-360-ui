import { useState, useEffect } from 'react';
import {
  Button,
  TextField,
  Grid,
  MenuItem,
  Dialog,
  DialogContent,
  CardHeader,
} from '@mui/material';
import CropPoster from '../CropPoster';
import PosterCheck from '../ApprovedDialogue';
import AddCircleRoundedIcon from '@mui/icons-material/AddCircleRounded';
import ChangeCircleRoundedIcon from '@mui/icons-material/ChangeCircleRounded';
import { useUser } from 'hooks';
import involvementService from 'services/involvements';
import sessionService from 'services/session';
import { useLocation } from 'react-router-dom';
import styles from './UploadForm.module.scss';

const getCurrentDateTime = (daysFromNow = 0) => {
  const now = new Date();
  now.setDate(now.getDate() + daysFromNow);
  const pad = (value) => String(value).padStart(2, '0');

  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(
    now.getHours(),
  )}:00`;
};

const setMinutesToZero = (dateTime) => {
  if (!dateTime) return '';

  const [date, time] = dateTime.split('T');
  if (!date || !time || time.length < 2) return dateTime;

  return `${date}T${time.slice(0, 2)}:00`;
};

const UploadForm = ({
  onClose,
  onCropSubmit,
  poster,
  onSubmitSuccess,
  createSnackbar,
  onTvCropSubmit,
  uploadType = 'poster',
}) => {
  const isEditing = !!poster;
  const isTvOnly = uploadType === 'tv';

  const [priorityStatus, setPriorityStatus] = useState('');
  const [selectedClub, setSelectedClub] = useState('');
  const [openCropPoster, setOpenCropPoster] = useState(false);
  const [openTvSlideCropper, setOpenTvSlideCropper] = useState(false);
  const [openPosterCheck, setOpenPosterCheck] = useState(false);
  const [startTime, setStartTime] = useState(() => getCurrentDateTime());
  // Default the end a day after the start so the form isn't invalid out of the box.
  const [endTime, setEndTime] = useState(() => getCurrentDateTime(1));
  const endBeforeStart =
    Boolean(startTime) && Boolean(endTime) && new Date(endTime) <= new Date(startTime);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitDisabled, setIsSubmitDisabled] = useState(true);
  const { profile } = useUser();
  const [availableClubs, setAvailableClubs] = useState([]);
  const [selectedSession, setSelectedSession] = useState('');
  const location = useLocation();
  const sessionFromURL = new URLSearchParams(location.search).get('session');
  const [croppedImage, setCroppedImage] = useState(null);
  const [tvSlideImage, setTvSlideImage] = useState(null);

  useEffect(() => {
    if (poster) {
      setPriorityStatus(poster.Priority === 1 ? 1 : 2); // based on your Priority logic
      setSelectedClub(poster.ClubCode);
      setStartTime(setMinutesToZero(poster.VisibleDate));
      setEndTime(setMinutesToZero(poster.ExpirationDate));
      setTitle(poster.Title);
      setDescription(poster.Description);
      setCroppedImage(poster.ImagePath);
    }
  }, [poster]);

  /**
   * If no session is specified in the URL, load the current session.
   * If the user has no involements in the current session, search forward
   * through future sessions until one with invovlement is found, and select it
   */
  useEffect(() => {
    const loadButton = async () => {
      if (sessionFromURL) {
        setSelectedSession(sessionService.encodeSessionCode(sessionFromURL));
      } else {
        const { SessionCode: currentSessionCode } = await sessionService.getCurrent();

        const [involvements, sessions] = await Promise.all([
          involvementService.getAll(currentSessionCode),
          sessionService.getAll(),
        ]);

        if (involvements.length === 0) {
          let IndexOfCurrentSession = sessions.findIndex(
            (session) => session.SessionCode === currentSessionCode,
          );

          for (let k = IndexOfCurrentSession + 1; k < sessions.length; k++) {
            const newInvolvements = await involvementService.getAll(sessions[k].SessionCode);
            if (newInvolvements.length !== 0) {
              setSelectedSession(sessions[k].SessionCode);

              break;
            }
          }
        } else {
          setSelectedSession(currentSessionCode);
        }
      }
    };
    loadButton();
  }, [sessionFromURL]);

  const handleCropSubmit = (imageData) => {
    setCroppedImage(imageData);
    setOpenCropPoster(false);
    onCropSubmit?.(imageData);
  };

  const handleTvSlideCropSubmit = (imageData) => {
    setTvSlideImage(imageData);
    setOpenTvSlideCropper(false);
    onTvCropSubmit?.(imageData);
  };

  // Anyone may upload a poster for any club offered in the selected session; the backend
  // only requires that ACT_CDE refers to an existing activity (FK to ACT_INFO).
  useEffect(() => {
    const loadClubs = async () => {
      try {
        setAvailableClubs(await involvementService.getAll(selectedSession));
      } catch (error) {
        console.error('Failed to load clubs:', error);
        setAvailableClubs([]);
      }
    };

    if (selectedSession) {
      loadClubs();
    }
  }, [selectedSession]);

  useEffect(() => {
    const checkIfFormIsValid = () => {
      const imageIsValid = isEditing
        ? true
        : isTvOnly
          ? Boolean(tvSlideImage)
          : Boolean(croppedImage);
      // Mirrors what the backend needs to accept a poster: a club (ACT_CDE), a title,
      // an image, valid display dates with the end after the start, and a logged-in uploader.
      const datesAreValid =
        Boolean(startTime) && Boolean(endTime) && new Date(endTime) > new Date(startTime);
      const isValid =
        Boolean(profile?.AD_Username) &&
        datesAreValid &&
        title.trim() &&
        description.trim() &&
        imageIsValid &&
        (isEditing || Boolean(selectedClub)) &&
        (selectedClub !== 'CEC' || priorityStatus);

      setIsSubmitDisabled(!isValid);
    };

    checkIfFormIsValid();
  }, [
    startTime,
    endTime,
    title,
    description,
    selectedClub,
    croppedImage,
    tvSlideImage,
    priorityStatus,
    isEditing,
    isTvOnly,
    poster,
    profile,
  ]);

  const handleClubChange = (event) => {
    setSelectedClub(event.target.value);
  };
  const handlePriorityChange = (event) => {
    setPriorityStatus(event.target.value);
  };

  const posterInfo = () => {
    return {
      ACT_CDE: selectedClub,
      Title: title,
      Description: description,
      ImagePath: isTvOnly ? tvSlideImage : croppedImage,
      VisibleDate: startTime,
      ExpirationDate: endTime,
      UploaderADUsername: profile?.AD_Username,
      Priority: priorityStatus === 1 ? 1 : 0,
      Status: 1,
    };
  };

  const tvSlidePosterInfo = () => ({
    ...posterInfo(),
    ImagePath: tvSlideImage,
  });

  const getTextFieldSX = (color) => ({
    '& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline': {
      borderColor: 'var(--mui-palette-link-main)',
    },
  });

  return (
    <form className={styles.uploadFormContainer}>
      <Dialog open={openPosterCheck} onClose={() => setOpenPosterCheck(false)}>
        <DialogContent className={styles.dialogContent}>
          <PosterCheck
            open={openPosterCheck}
            onClose={() => setOpenPosterCheck(false)}
            posterInfo={posterInfo()}
            tvSlidePosterInfo={!isTvOnly && tvSlideImage ? tvSlidePosterInfo() : undefined}
            isEditing={isEditing}
            posterId={poster?.ID}
            onSubmitSuccess={onSubmitSuccess}
            createSnackbar={createSnackbar}
          />
        </DialogContent>
      </Dialog>
      <Dialog open={openTvSlideCropper} onClose={() => setOpenTvSlideCropper(false)}>
        <CropPoster
          open={openTvSlideCropper}
          onClose={() => setOpenTvSlideCropper(false)}
          onSubmit={handleTvSlideCropSubmit}
          orientation="landscape"
          title="Upload TV Slide"
        />
      </Dialog>
      <Dialog open={openCropPoster} onClose={() => setOpenCropPoster(false)}>
        <CardHeader
          title={
            <Grid container direction="row" alignItems="center" className={styles.gridItemHeader}>
              <Grid item xs={7} align="left">
                &nbsp;Upload Poster
              </Grid>
            </Grid>
          }
          className={styles.gc360_header}
        />
        <DialogContent className={styles.dialogContent}>
          <CropPoster
            open={openCropPoster}
            onClose={() => setOpenCropPoster(false)}
            onSubmit={handleCropSubmit}
          />
        </DialogContent>
      </Dialog>
      <Grid container spacing={0.75}>
        <Grid item xs={12} md={6} className={styles.gridItem}>
          Display After
          <TextField
            type="datetime-local"
            variant="outlined"
            fullWidth
            required
            value={startTime}
            onChange={(e) => setStartTime(setMinutesToZero(e.target.value))}
            inputProps={{ step: 3600 }}
            InputLabelProps={{
              classes: {
                focused: styles.textFieldLabelFocused,
              },
            }}
            InputProps={{
              classes: {
                root: styles.textFieldRootFocused,
              },
            }}
            sx={getTextFieldSX('var(--mui-palette-secondary-main)')}
          />
        </Grid>
        <Grid item xs={12} md={6} className={styles.gridItem}>
          Display Until
          <TextField
            type="datetime-local"
            variant="outlined"
            fullWidth
            required
            value={endTime}
            onChange={(e) => setEndTime(setMinutesToZero(e.target.value))}
            error={endBeforeStart}
            helperText={endBeforeStart ? 'Must be after "Display After"' : ''}
            inputProps={{ step: 3600 }}
            InputLabelProps={{
              classes: {
                focused: styles.textFieldLabelFocused,
              },
            }}
            InputProps={{
              classes: {
                root: styles.textFieldRootFocused,
              },
            }}
            sx={getTextFieldSX('var(--mui-palette-secondary-main)')}
          />
        </Grid>
        <Grid item xs={12} className={`${styles.gridItem} ${styles.formField}`}>
          <TextField
            label="Title"
            variant="outlined"
            fullWidth
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            InputLabelProps={{
              classes: {
                focused: styles.textFieldLabelFocused,
              },
            }}
            inputProps={{
              maxLength: 64,
            }}
            helperText={`${title.length}/64`}
            sx={getTextFieldSX('var(--mui-palette-secondary-main)')}
          />
        </Grid>
        <Grid item xs={12} className={styles.gridItem}>
          <TextField
            multiline
            minRows={2}
            maxRows={2}
            label="Description"
            variant="outlined"
            fullWidth
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            InputLabelProps={{
              classes: {
                focused: styles.textFieldLabelFocused,
              },
            }}
            inputProps={{
              maxLength: 256,
            }}
            helperText={`${description.length}/256`}
            sx={getTextFieldSX('var(--mui-palette-secondary-main)')}
          />
        </Grid>
        <Grid item xs={12} className={styles.gridItem}>
          {!isEditing && (
            <TextField
              select
              label="Select Club"
              required
              value={selectedClub}
              onChange={handleClubChange}
              variant="outlined"
              fullWidth
              InputLabelProps={{
                classes: {
                  focused: styles.textFieldLabelFocused,
                },
              }}
              InputProps={{
                classes: {
                  root: styles.textFieldRootFocused,
                },
              }}
              sx={getTextFieldSX('var(--mui-palette-secondary-main)')}
            >
              {availableClubs.map((involvement) => (
                <MenuItem key={involvement.ActivityCode} value={involvement.ActivityCode}>
                  {involvement.ActivityDescription}
                </MenuItem>
              ))}
            </TextField>
          )}
        </Grid>
        {/* Restricts priority selection to site admins; implement role-based check */}
        {selectedClub === 'CEC' && (
          <Grid item xs={12} className={styles.gridItem}>
            <TextField
              select
              label="Priority"
              value={priorityStatus}
              onChange={handlePriorityChange}
              variant="outlined"
              fullWidth
              required
              InputLabelProps={{
                classes: {
                  focused: styles.textFieldLabelFocused,
                },
              }}
              InputProps={{
                classes: {
                  root: styles.textFieldRootFocused,
                },
              }}
              sx={getTextFieldSX('var(--mui-palette-secondary-main)')}
            >
              <MenuItem key={'Yes'} value={1}>
                Yes
              </MenuItem>
              <MenuItem key={'No'} value={2}>
                No
              </MenuItem>
            </TextField>
          </Grid>
        )}

        <Grid item xs={12} className={styles.gridItem}>
          {!isTvOnly && !croppedImage && (
            <Button
              variant="contained"
              className={styles.uploadPosterButton}
              onClick={() => setOpenCropPoster(true)}
            >
              <AddCircleRoundedIcon />
              &nbsp;Upload Poster
            </Button>
          )}
          {!isTvOnly && croppedImage && (
            <Button
              variant="contained"
              className={styles.uploadPosterButton}
              onClick={() => setOpenCropPoster(true)}
            >
              <ChangeCircleRoundedIcon />
              &nbsp;Change Poster
            </Button>
          )}
        </Grid>
        <Grid item xs={12} className={styles.gridItem}>
          {!isEditing &&
            isTvOnly &&
            (!tvSlideImage ? (
              <Button
                type="button"
                variant="contained"
                className={styles.uploadPosterButton}
                onClick={() => setOpenTvSlideCropper(true)}
              >
                <AddCircleRoundedIcon />
                &nbsp;Upload TV Display
              </Button>
            ) : (
              <Button
                type="button"
                variant="contained"
                className={styles.uploadPosterButton}
                onClick={() => setOpenTvSlideCropper(true)}
              >
                <ChangeCircleRoundedIcon />
                &nbsp;Change TV Display
              </Button>
            ))}
        </Grid>
        <Grid item xs={6} className={styles.gridItem}>
          <Button
            variant="outlined"
            color="primary"
            className={styles.cancelButton}
            onClick={onClose}
          >
            Cancel
          </Button>
        </Grid>
        <Grid item xs={6} className={styles.gridItem}>
          <Button
            onClick={() => setOpenPosterCheck(true)}
            type="button"
            variant="contained"
            color="primary"
            className={styles.submitButton}
            disabled={isSubmitDisabled}
          >
            Submit
          </Button>
        </Grid>
      </Grid>
    </form>
  );
};

export default UploadForm;
